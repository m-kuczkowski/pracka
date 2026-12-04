import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFile } from 'node:fs/promises';
import { defaultSettings } from '../src/lib/domain';
const w = '10000000-0000-4000-8000-000000000001',
  other = '10000000-0000-4000-8000-000000000002',
  admin = '20000000-0000-4000-8000-000000000001',
  member = '20000000-0000-4000-8000-000000000002',
  outsider = '20000000-0000-4000-8000-000000000003',
  job = '30000000-0000-4000-8000-000000000001';
let db: PGlite;
async function identity(id: string, role = 'authenticated') {
  await db.exec(
    `reset role; select set_config('request.jwt.claim.sub','${id}',false);select set_config('request.jwt.claim.role','${role}',false);set role ${role};`,
  );
}
beforeAll(async () => {
  db = new PGlite({ extensions: { pgcrypto } });
  await db.exec(
    `create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create schema storage;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;create function auth.role() returns text language sql stable as $$select current_setting('request.jwt.claim.role',true)$$;grant usage on schema public,auth,storage to anon,authenticated,service_role;create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);alter table storage.objects enable row level security;grant select,insert,delete on storage.objects to anon,authenticated;grant all on all tables in schema storage to service_role;`,
  );
  await db.exec(await readFile('supabase/migrations/001_jobpilot.sql', 'utf8'));
  await db.exec(await readFile('supabase/migrations/20261011172953_harden_launch.sql', 'utf8'));
  await db.exec(await readFile('supabase/migrations/20261204190000_query_indexes.sql', 'utf8'));
  await db.exec(await readFile('supabase/migrations/20261204200000_agent_offers.sql', 'utf8'));
  await db.exec(
    `grant select on all tables in schema public to anon;grant all on all tables in schema public to service_role;insert into workspaces(id,name) values('${w}','Demo'),('${other}','Other');insert into auth.users values('${admin}'),('${member}'),('${outsider}');insert into workspace_members(workspace_id,user_id,role,approved) values('${w}','${admin}','admin',true),('${w}','${member}','member',true);insert into jobs(id,workspace_id,data) values('${job}','${w}','{"title":"private","source":"test","sourceJobId":"1","canonicalUrl":"https://example.invalid/1"}');insert into storage.objects(bucket_id,name) values('private-cvs','${w}/cv/original.docx');`,
  );
  await db.query('insert into workspace_settings(workspace_id,data) values($1,$2)', [
    w,
    JSON.stringify({ value: defaultSettings }),
  ]);
}, 30000);
afterAll(async () => {
  await db.close();
});
describe('migration on real PostgreSQL (PGlite); Auth/Storage schemas are emulated', () => {
  it('anonymous cannot read private jobs or objects', async () => {
    await identity('', 'anon');
    expect((await db.query('select * from jobs')).rows).toHaveLength(0);
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0);
  });
  it('authenticated but uninvited has no workspace access', async () => {
    await identity(outsider);
    expect((await db.query('select * from jobs')).rows).toHaveLength(0);
    expect((await db.query('select * from workspace_members')).rows).toHaveLength(0);
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0);
  });
  it('approved members can read, cannot admit themselves or a third person', async () => {
    await identity(member);
    expect((await db.query('select * from jobs')).rows).toHaveLength(1);
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(1);
    await expect(
      db.exec(`insert into workspace_members values('${w}','${outsider}','member',true,now())`),
    ).rejects.toThrow();
    await identity('', 'service_role');
    await expect(
      db.exec(`insert into workspace_members values('${w}','${outsider}','member',true,now())`),
    ).rejects.toThrow('two approved');
  });
  it('members cannot change sources or settings', async () => {
    await identity(member);
    await expect(
      db.query('insert into job_sources(workspace_id,data) values($1,$2)', [w, '{}']),
    ).rejects.toThrow();
    expect(
      (await db.exec(`update workspace_settings set data='{}' where workspace_id='${w}'`))[0]
        .affectedRows,
    ).toBe(0);
  });
  it('agent offers: members read, only the service role writes, rev updates are conditional', async () => {
    await identity('', 'service_role');
    await db.query('insert into agent_offers(workspace_id,offer_id,rev,data) values($1,$2,1,$3)', [
      w,
      'PL-1',
      '{}',
    ]);
    await expect(
      db.query('insert into agent_offers(workspace_id,offer_id,rev,data) values($1,$2,1,$3)', [
        w,
        '../x',
        '{}',
      ]),
    ).rejects.toThrow();
    const stale = await db.query(
      `update agent_offers set rev=2 where workspace_id=$1 and offer_id='PL-1' and rev=5`,
      [w],
    );
    expect(stale.affectedRows).toBe(0);
    await identity(member);
    expect((await db.query('select * from agent_offers')).rows).toHaveLength(1);
    await expect(
      db.query('insert into agent_offers(workspace_id,offer_id,rev,data) values($1,$2,1,$3)', [
        w,
        'PL-2',
        '{}',
      ]),
    ).rejects.toThrow();
    await identity(outsider);
    expect((await db.query('select * from agent_offers')).rows).toHaveLength(0);
    await identity('', 'anon');
    expect((await db.query('select * from agent_offers')).rows).toHaveLength(0);
  });
  it('cross-workspace foreign keys reject forged application links', async () => {
    await identity('', 'service_role');
    await expect(
      db.query('insert into job_applications(workspace_id,data) values($1,$2)', [
        other,
        JSON.stringify({ jobId: job, cvId: null }),
      ]),
    ).rejects.toThrow();
  });
  it('private bucket and immutable binaries', async () => {
    await identity('', 'service_role');
    expect(
      (await db.query<{ public: boolean }>('select public from storage.buckets')).rows[0].public,
    ).toBe(false);
    await identity(member);
    await expect(db.exec(`update storage.objects set name='x'`)).rejects.toThrow();
  });
  it('budget reservations are atomic and respect UTC, combined public monthly budget', async () => {
    await identity('', 'service_role');
    const reservation = await db.query<{ reserve_budget: { id: string } }>(
      'select reserve_budget($1,$2,$3,$4,$5,$6,$7)',
      [w, '40000000-0000-4000-8000-000000000001', 'GROUP_A', 199000, 8, 200000, 10],
    );
    expect(reservation.rows[0].reserve_budget.id).toBeTruthy();
    await expect(
      db.query('select reserve_budget($1,$2,$3,$4,$5,$6,$7)', [
        w,
        '40000000-0000-4000-8000-000000000002',
        'GROUP_A',
        2000,
        0,
        200000,
        10,
      ]),
    ).rejects.toThrow('exhausted');
    await expect(
      db.query('select reserve_budget($1,$2,$3,$4,$5,$6,$7)', [
        w,
        '40000000-0000-4000-8000-000000000003',
        'GROUP_B',
        100,
        3,
        2000000,
        10,
      ]),
    ).rejects.toThrow('exhausted');
  });
  it('run idempotency and exclusive leased task claims', async () => {
    await identity('', 'service_role');
    const payload = {
      id: '50000000-0000-4000-8000-000000000001',
      key: 'test-key',
      status: 'QUEUED',
      kind: 'DAILY',
    };
    const one = await db.query<{ create_run: { id: string } }>('select create_run($1,$2)', [
      w,
      JSON.stringify(payload),
    ]);
    const two = await db.query<{ create_run: { id: string } }>('select create_run($1,$2)', [
      w,
      JSON.stringify({ ...payload, id: '50000000-0000-4000-8000-000000000002' }),
    ]);
    expect(one.rows[0].create_run.id).toBe(payload.id);
    expect(one.rows[0].create_run.id).toBe(two.rows[0].create_run.id);
    await db.query('insert into processing_tasks(workspace_id,data) values($1,$2)', [
      w,
      JSON.stringify({
        runId: payload.id,
        kind: 'SOURCE',
        status: 'PENDING',
        attempts: 0,
        availableAt: new Date().toISOString(),
      }),
    ]);
    const task = await db.query<{ claim_task: { data: { leaseToken: string } } }>(
      'select claim_task($1)',
      [w],
    );
    expect(task.rows[0].claim_task.data.leaseToken).toBeTruthy();
    expect(
      (await db.query<{ claim_task: unknown }>('select claim_task($1)', [w])).rows[0].claim_task,
    ).toBeNull();
  });
  it('generation leases are exclusive, token-bound and service-only', async () => {
    await identity('', 'service_role');
    expect(
      (
        await db.query<{ acquire_operation: boolean }>('select acquire_operation($1,$2,$3)', [
          w,
          'cv-key',
          'one',
        ])
      ).rows[0].acquire_operation,
    ).toBe(true);
    expect(
      (
        await db.query<{ acquire_operation: boolean }>('select acquire_operation($1,$2,$3)', [
          w,
          'cv-key',
          'two',
        ])
      ).rows[0].acquire_operation,
    ).toBe(false);
    await db.query('select release_operation($1,$2,$3)', [w, 'cv-key', 'wrong']);
    expect(
      (
        await db.query<{ acquire_operation: boolean }>('select acquire_operation($1,$2,$3)', [
          w,
          'cv-key',
          'two',
        ])
      ).rows[0].acquire_operation,
    ).toBe(false);
    await db.query('select release_operation($1,$2,$3)', [w, 'cv-key', 'one']);
    expect(
      (
        await db.query<{ acquire_operation: boolean }>('select acquire_operation($1,$2,$3)', [
          w,
          'cv-key',
          'two',
        ])
      ).rows[0].acquire_operation,
    ).toBe(true);
    await identity(member);
    await expect(
      db.query('select acquire_operation($1,$2,$3)', [w, 'forged', 'three']),
    ).rejects.toThrow();
  });
  it('approved content and original metadata cannot be overwritten directly', async () => {
    await identity('', 'service_role');
    const id = '60000000-0000-4000-8000-000000000001';
    await db.query('insert into cv_versions(id,workspace_id,data) values($1,$2,$3)', [
      id,
      w,
      JSON.stringify({
        status: 'APPROVED',
        content: { name: 'Anna', sections: [] },
        originalPath: w + '/cv/original.docx',
        originalName: 'original.docx',
      }),
    ]);
    await identity(member);
    await expect(
      db.query(
        "update cv_versions set data=jsonb_set(data,'{content,name}','\"Other\"') where id=$1",
        [id],
      ),
    ).rejects.toThrow('approved CV content immutable');
    await expect(
      db.query(
        "update cv_versions set data=jsonb_set(data,'{originalPath}','\"other\"') where id=$1",
        [id],
      ),
    ).rejects.toThrow('metadata immutable');
  });
  it('launch SQL audit runs read-only and confirms RLS, private bucket and service-only RPCs', async () => {
    await identity('', 'service_role');
    const results = await db.exec(await readFile('supabase/verify-launch.sql', 'utf8'));
    for (const index of [0, 1, 2, 3]) {
      expect(results[index].rows.length).toBeGreaterThan(0);
      expect(results[index].rows.every((row) => (row as { ok: boolean }).ok)).toBe(true);
    }
    expect(results[4].rows.length).toBeGreaterThan(0);
    expect(results[5].rows.length).toBeGreaterThan(0);
  });
});
