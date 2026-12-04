import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  FileBackend,
  acknowledge,
  addPackage,
  decide,
  pendingDecisions,
  reservation,
  reviewItems,
  waitForDecisions,
} from '../src/lib/review/store';
import { createReviewServer, watchNewCVs } from '../src/lib/review/server';
import { packageFromArgs } from '../src/lib/review/cli';
import { launchAgentPlist } from '../src/lib/review/service';
import { init } from '../src/lib/review/init';
import { readEnvFile, setEnvValues } from '../src/lib/review/envfile';
import { copyFile, mkdir, readFile, stat } from 'node:fs/promises';
import { reviewBackend } from '../src/lib/review/backend';
import { selfTest } from '../src/lib/review/selftest';

let dir: string, backend: FileBackend, pdf: string;
const pkg = (extra: object = {}) => ({
  offerId: 'PL-001',
  agent: 'codex',
  company: 'Fikcyjna Sp. z o.o.',
  title: 'Specjalistka ds. operacji',
  url: 'https://example.invalid/oferta',
  cv: pdf,
  ...extra,
});
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'review-'));
  backend = new FileBackend(path.join(dir, 'store'));
  pdf = path.join(dir, 'cv.pdf');
  await writeFile(pdf, '%PDF-1.4 fictional');
  await writeFile(path.join(dir, 'cv.txt'), 'text');
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe('shared reservations', () => {
  it('lets exactly one of two simultaneous agents reserve an offer', async () => {
    const results = await Promise.all([
      reservation(backend, 'RACE-1', 'codex', 'reserve'),
      reservation(backend, 'RACE-1', 'claude', 'reserve'),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const winner = results[0].ok ? 'codex' : 'claude';
    expect(await reservation(backend, 'RACE-1', winner, 'reserve')).toEqual({
      ok: true,
      state: 'reserved',
    });
    expect(await reservation(backend, 'RACE-1', winner, 'release')).toEqual({
      ok: true,
      state: 'released',
    });
    expect((await reservation(backend, 'RACE-1', 'codex', 'reserve')).ok).toBe(true);
  });
  it('takes over an expired reservation', async () => {
    await reservation(backend, 'OLD-1', 'claude', 'reserve');
    const item = (await backend.get('OLD-1'))!;
    item.reservation!.expiresAt = new Date(Date.now() - 1000).toISOString();
    await backend.put({ ...item, rev: item.rev + 1 }, item.rev);
    expect((await reservation(backend, 'OLD-1', 'codex', 'reserve')).ok).toBe(true);
  });
});

describe('review flow', () => {
  it('runs reserve → fix loop → accept → send and maps decisions to sheet statuses', async () => {
    await expect(addPackage(backend, pkg())).rejects.toThrow('zarezerwuj');
    await reservation(backend, 'PL-001', 'codex', 'reserve');
    expect(await reservation(backend, 'PL-001', 'claude', 'reserve')).toEqual({
      ok: false,
      reason: 'taken:codex',
    });
    await addPackage(backend, pkg());
    await expect(addPackage(backend, pkg())).rejects.toThrow('czeka na decyzję');
    await expect(decide(backend, { offerId: 'PL-001', version: 1, type: 'fix' })).rejects.toThrow(
      'Opisz',
    );
    await decide(backend, { offerId: 'PL-001', version: 1, type: 'fix', comment: 'Skróć opis' });
    expect(await pendingDecisions(backend, 'codex')).toMatchObject([
      { offerId: 'PL-001', sheetStatus: 'Do poprawy', comment: 'Skróć opis' },
    ]);
    expect(await pendingDecisions(backend, 'claude')).toEqual([]);
    await expect(addPackage(backend, pkg())).rejects.toThrow('potwierdź odbiór');
    await acknowledge(backend, 'PL-001');
    await addPackage(backend, pkg());
    expect(await reservation(backend, 'PL-001', 'codex', 'start')).toEqual({
      ok: false,
      reason: 'not-approved',
    });
    await decide(backend, { offerId: 'PL-001', version: 2, type: 'accept' });
    expect((await reservation(backend, 'PL-001', 'codex', 'start')).ok).toBe(false);
    await acknowledge(backend, 'PL-001');
    expect(await reservation(backend, 'PL-001', 'claude', 'start')).toMatchObject({ ok: false });
    expect(await reservation(backend, 'PL-001', 'codex', 'start')).toEqual({
      ok: true,
      state: 'sending',
    });
    expect((await reservation(backend, 'PL-001', 'codex', 'release')).ok).toBe(false);
    expect(await reservation(backend, 'PL-001', 'codex', 'sent')).toEqual({
      ok: true,
      state: 'sent',
    });
    expect((await reviewItems(backend))[0].versions).toHaveLength(2);
  });
  it('blocks a rejected offer from further work', async () => {
    await reservation(backend, 'PL-009', 'claude', 'reserve');
    await addPackage(backend, pkg({ offerId: 'PL-009', agent: 'claude' }));
    await decide(backend, { offerId: 'PL-009', version: 1, type: 'reject', comment: 'Za daleko' });
    expect((await pendingDecisions(backend, 'claude'))[0].sheetStatus).toBe('Oferta odrzucona');
    await reservation(backend, 'PL-009', 'claude', 'release');
    expect(await reservation(backend, 'PL-009', 'codex', 'reserve')).toEqual({
      ok: false,
      reason: 'rejected',
    });
  });
  it('rejects unsafe IDs, file types and non-https links', async () => {
    await expect(reservation(backend, '../x', 'codex', 'reserve')).rejects.toThrow();
    await reservation(backend, 'A', 'codex', 'reserve');
    await expect(
      addPackage(backend, pkg({ offerId: 'A', cv: path.join(dir, 'cv.txt') })),
    ).rejects.toThrow('PDF');
    await expect(
      addPackage(backend, pkg({ offerId: 'A', url: 'javascript:alert(1)' })),
    ).rejects.toThrow();
  });
  it('requires Supabase unless the single-computer mode is explicit', () => {
    expect(() => reviewBackend({})).toThrow('SUPABASE_SERVICE_ROLE_KEY');
    expect(reviewBackend({ REVIEW_BACKEND: 'file', REVIEW_DIR: dir }).backend).toBeInstanceOf(
      FileBackend,
    );
  });
});

describe('agent conveniences', () => {
  it('builds a package from flags, keeps repeated changes and shows them per version', async () => {
    const input = packageFromArgs(
      [
        'FLAG-1',
        '--cv',
        'cv.pdf',
        '--company',
        'Firma',
        '--title',
        'Analityczka',
        '--change',
        'Skrócono podsumowanie',
        '--change',
        'Dodano SQL',
        '--risk',
        'Brak SAP',
      ],
      'codex',
      dir,
    );
    expect(input).toMatchObject({
      offerId: 'FLAG-1',
      agent: 'codex',
      cv: pdf,
      risks: ['Brak SAP'],
    });
    await reservation(backend, 'FLAG-1', 'codex', 'reserve');
    const item = await addPackage(backend, input);
    expect(item.versions[0].changes).toEqual(['Skrócono podsumowanie', 'Dodano SQL']);
  });
  it('wait returns empty after the timeout and the decision once it arrives', async () => {
    expect(
      await waitForDecisions(backend, 'codex', {
        offerId: 'FLAG-1',
        timeoutMs: 50,
        intervalMs: 10,
      }),
    ).toEqual([]);
    const waiting = waitForDecisions(backend, 'codex', {
      offerId: 'FLAG-1',
      timeoutMs: 5000,
      intervalMs: 20,
    });
    await decide(backend, { offerId: 'FLAG-1', version: 1, type: 'accept' });
    expect((await waiting).map((d) => d.sheetStatus)).toEqual(['Zatwierdzona']);
  });
  it('notifies only about CVs added after the watcher started', async () => {
    const fresh = new FileBackend(path.join(dir, 'watch'));
    await reservation(fresh, 'OLD', 'codex', 'reserve');
    await addPackage(fresh, pkg({ offerId: 'OLD' }));
    const seen: string[] = [];
    const watcher = watchNewCVs(fresh, (t) => seen.push(t), 60000);
    await watcher.ready;
    await reservation(fresh, 'NEW', 'claude', 'reserve');
    await addPackage(fresh, pkg({ offerId: 'NEW', agent: 'claude', company: 'Nowa' }));
    await watcher.check();
    await watcher.check();
    watcher.stop();
    expect(seen).toEqual(['Nowa · Specjalistka ds. operacji']);
  });
  it('service plist passes proxy settings but never secrets', () => {
    const plist = launchAgentPlist({
      node: '/usr/local/bin/node',
      repo: '/Users/a&b/pracka',
      port: 4319,
      env: {
        HTTPS_PROXY: 'http://proxy:8080',
        SUPABASE_SERVICE_ROLE_KEY: 'sb_secret_x',
        PATH: '/bin',
      },
    });
    expect(plist).toContain('<key>HTTPS_PROXY</key><string>http://proxy:8080</string>');
    expect(plist).toContain('/Users/a&amp;b/pracka/.env');
    expect(plist).not.toContain('sb_secret');
  });
});

describe('init', () => {
  it('creates .env from the template, records the agent and asks the user for Supabase keys', async () => {
    const cwd = path.join(dir, 'init');
    await mkdir(cwd);
    await copyFile('.env.example', path.join(cwd, '.env.example'));
    const lines: string[] = [];
    const env: Record<string, string | undefined> = {};
    const ok = await init({
      cwd,
      env,
      agent: 'claude',
      service: false,
      log: (l) => lines.push(l),
      installService: async () => {},
    });
    expect(ok).toBe(false);
    expect(lines.join('\n')).toContain('STOP');
    expect(lines.join('\n')).toContain('SUPABASE_SERVICE_ROLE_KEY');
    const file = await readEnvFile(path.join(cwd, '.env'));
    expect(file.REVIEW_AGENT).toBe('claude');
    expect(file.DEMO_MODE).toBe('true');
    expect((await stat(path.join(cwd, '.env'))).mode & 0o777).toBe(0o600);
    await expect(
      init({ cwd, env: {}, service: false, log: () => {}, installService: async () => {} }),
    ).resolves.toBe(false);
  });
  it('replaces existing keys and appends new ones without touching other lines', async () => {
    const file = path.join(dir, 'replace.env');
    await writeFile(file, '# komentarz\nA=1\nB=\n');
    await setEnvValues(file, { B: 'x', C: 'y' });
    expect(await readEnvFile(file)).toEqual({ A: '1', B: 'x', C: 'y' });
    expect(await readFile(file, 'utf8')).toContain('# komentarz');
  });
});

describe('self-test', () => {
  it('passes end to end and removes its record', async () => {
    const fresh = new FileBackend(path.join(dir, 'selftest'));
    const lines: string[] = [];
    await selfTest(fresh, (l) => lines.push(l));
    expect(lines.at(-1)).toBe('Wszystko działa.');
    expect(await fresh.list()).toEqual([]);
  });
});

describe('review server', () => {
  it('serves only to localhost and requires the session token for decisions', async () => {
    await reservation(backend, 'PL-002', 'codex', 'reserve');
    await addPackage(backend, pkg({ offerId: 'PL-002' }));
    const { server, token } = createReviewServer(backend);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const page = await fetch(base + '/');
      expect(page.headers.get('content-security-policy')).toContain("script-src 'nonce-");
      const html = await page.text();
      expect(html).toContain(token);
      const script = /<script nonce="[^"]+">([\s\S]*)<\/script>/.exec(html)![1];
      expect(() => new Function(script)).not.toThrow();
      const items = await (await fetch(base + '/api/items')).json();
      expect(items.items.map((i: { offerId: string }) => i.offerId)).toContain('PL-002');
      const cv = await fetch(base + '/cv/PL-002/1');
      expect(cv.headers.get('content-type')).toBe('application/pdf');
      expect(await cv.text()).toBe('%PDF-1.4 fictional');
      expect((await fetch(base + '/cv/..%2Fstore/1')).status).toBe(404);
      const body = JSON.stringify({ offerId: 'PL-002', version: 1, type: 'accept' });
      const json = { 'Content-Type': 'application/json' };
      expect(
        (await fetch(base + '/api/decide', { method: 'POST', headers: json, body })).status,
      ).toBe(403);
      const ok = await fetch(base + '/api/decide', {
        method: 'POST',
        headers: { ...json, 'X-Review-Token': token },
        body,
      });
      expect(ok.status).toBe(200);
      expect(
        (await pendingDecisions(backend)).find((d) => d.offerId === 'PL-002')?.sheetStatus,
      ).toBe('Zatwierdzona');
      const rebinding = await new Promise<number>((resolve) => {
        http
          .get(base + '/api/items', { headers: { host: 'evil.example' } }, (res) => {
            res.resume();
            resolve(res.statusCode ?? 0);
          })
          .on('error', () => resolve(0));
      });
      expect(rebinding).toBe(403);
    } finally {
      server.close();
    }
  });
});
