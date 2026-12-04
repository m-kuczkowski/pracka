import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { Repository, row, localTransaction, tableNames } from '../src/lib/server/repository';
import { seedDemo, getSettings, saveSettings } from '../src/lib/server/seed';
import { enqueueRun, work, buildReport } from '../src/lib/server/pipeline';
import { tailorCV } from '../src/lib/cv/service';
import { notifyAfterSave } from '../src/lib/server/notifications';
import type { Task } from '../src/lib/domain';
import { boardHint, coverageQueries } from '../src/lib/discovery/coverage';
import { feedbackRanking, normalize } from '../src/lib/discovery/normalize';
import * as ai from '../src/lib/ai/clients';
import * as http from '../src/lib/discovery/http';
import * as commute from '../src/lib/discovery/commute';
import { AIExecutionError } from '../src/lib/ai/errors';
const ws = randomUUID(),
  repo = new Repository(ws, null);
beforeAll(() => seedDemo(repo));
afterAll(() =>
  localTransaction((s) => {
    for (const t of tableNames)
      (s[t] as { workspace_id: string }[]) = s[t].filter((r) => r.workspace_id !== ws);
  }),
);
it('disabled AI preserves a real job and completes its task without reserving API usage', async () => {
  const ws = randomUUID(),
    repo = new Repository(ws, null);
  const settings = await getSettings(repo);
  const originalUsage = (await repo.list('usage_events')).length;
  vi.stubEnv('OPENAI_PUBLIC_ANALYSIS_API_KEY', 'public-test');
  vi.stubEnv('OPENAI_PRIVATE_CV_API_KEY', 'private-test');
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline commute'));
  try {
    await saveSettings(repo, { ...settings, paused: true, paidEnabled: false });
    const job = normalize(
      {
        id: 'launch-real',
        title: 'Office Assistant',
        company: 'Launch fixture',
        description: '100% English sufficient. Light work.',
        location: 'Thalwil',
        url: 'https://example.invalid/launch-real',
      },
      ws,
      'Fixture',
    );
    await repo.save('jobs', job);
    const run = {
      ...row(ws),
      kind: 'MANUAL' as const,
      key: 'launch-rules-only',
      status: 'RUNNING' as const,
      discovered: 1,
      duplicates: 0,
      errors: [],
      completedAt: null,
    };
    await repo.save('search_runs', run);
    const task: Task = {
      ...row(ws),
      runId: run.id,
      kind: 'JOB',
      payload: { jobId: job.id },
      status: 'PENDING',
      attempts: 0,
      availableAt: new Date().toISOString(),
      leaseUntil: null,
      leaseToken: null,
      error: null,
    };
    await repo.save('processing_tasks', task);
    await work(repo, 1);
    expect((await repo.get('processing_tasks', task.id))?.status).toBe('DONE');
    const saved = await repo.get('jobs', job.id);
    expect(saved?.risks.some((r) => r.includes('Ocena AI UNVERIFIED'))).toBe(true);
    expect(saved?.confidence).toBeLessThanOrEqual(60);
    expect((await repo.list('usage_events')).length).toBe(originalUsage);
    await repo.save('search_runs', { ...run, status: 'COMPLETE' });
  } finally {
    fetchMock.mockRestore();
    vi.unstubAllEnvs();
    await localTransaction((s) => {
      for (const table of tableNames)
        (s[table] as { workspace_id: string }[]) = s[table].filter((r) => r.workspace_id !== ws);
    });
  }
});
it.each(['UNKNOWN', 'RECORDED'] as const)(
  'never retries AI with %s usage; preserves the vacancy and records PARTIAL',
  async (usageState) => {
    const testWs = randomUUID(),
      testRepo = new Repository(testWs, null);
    const settings = await getSettings(testRepo);
    vi.stubEnv('OPENAI_PUBLIC_ANALYSIS_API_KEY', 'public-fixture');
    vi.stubEnv('OPENAI_PRIVATE_CV_API_KEY', 'private-fixture');
    const analyzer = vi
      .spyOn(ai, 'analyzeJob')
      .mockRejectedValue(new AIExecutionError('AI requires review', usageState));
    const link = vi.spyOn(http, 'verifyLink').mockResolvedValue('VERIFIED');
    const route = vi.spyOn(commute, 'getCommute').mockResolvedValue({
      origin: settings.origin,
      minutes: 15,
      walkingMinutes: 0,
      transfers: 0,
      departure: null,
      arrival: null,
      shiftCompatible: null,
      confidence: 55,
      checkedAt: new Date().toISOString(),
      source: 'fixture',
      estimated: true,
    });
    try {
      await saveSettings(testRepo, {
        ...settings,
        paidEnabled: true,
        paused: false,
        autoCV: false,
      });
      const job = normalize(
        {
          id: 'no-retry',
          title: 'Office Assistant',
          company: 'Fictional employer',
          description: 'Light work. English sufficient. 100%.',
          location: 'Zürich',
          country: 'CH',
          url: 'https://example.invalid/no-retry',
        },
        testWs,
        'Fixture',
      );
      await testRepo.save('jobs', job);
      const run = {
        ...row(testWs),
        kind: 'MANUAL' as const,
        key: 'no-ai-retry',
        status: 'RUNNING' as const,
        discovered: 1,
        duplicates: 0,
        errors: [],
        completedAt: null,
      };
      await testRepo.save('search_runs', run);
      const base = {
        runId: run.id,
        status: 'PENDING' as const,
        attempts: 0,
        availableAt: new Date(0).toISOString(),
        leaseUntil: null,
        leaseToken: null,
        error: null,
      };
      const task: Task = { ...row(testWs), ...base, kind: 'JOB', payload: { jobId: job.id } };
      await testRepo.save('processing_tasks', task);
      await testRepo.save('processing_tasks', {
        ...row(testWs),
        ...base,
        kind: 'REPORT',
        payload: {},
      });
      await work(testRepo, 4);
      await work(testRepo, 4);
      expect(analyzer).toHaveBeenCalledTimes(1);
      expect(await testRepo.get('processing_tasks', task.id)).toMatchObject({
        status: 'FAILED',
        attempts: 1,
      });
      expect((await testRepo.get('search_runs', run.id))?.status).toBe('PARTIAL');
      expect(await testRepo.list('daily_reports')).toHaveLength(1);
      expect(await testRepo.get('jobs', job.id)).toBeTruthy();
      expect(await testRepo.list('job_evaluation_passes')).toHaveLength(0);
    } finally {
      analyzer.mockRestore();
      link.mockRestore();
      route.mockRestore();
      vi.unstubAllEnvs();
      await localTransaction((s) => {
        for (const t of tableNames)
          (s[t] as { workspace_id: string }[]) = s[t].filter((r) => r.workspace_id !== testWs);
      });
    }
  },
);
it('DEMO seed is idempotent, includes independent illustrative passes and a CV diff', async () => {
  await seedDemo(repo);
  expect(await repo.list('jobs')).toHaveLength(15);
  expect(await repo.list('job_evaluation_passes')).toHaveLength(4);
  expect((await repo.list('cv_versions')).some((c) => c.changes.length)).toBe(true);
  expect((await getSettings(repo)).defaultCvId).toBeTruthy();
});
it('concurrent run triggers create one queue; reinitialization never resets tasks', async () => {
  const [a, b] = await Promise.all([
    enqueueRun(repo, 'MANUAL', 'test-one'),
    enqueueRun(repo, 'MANUAL', 'test-two'),
  ]);
  expect(a.id).toBe(b.id);
  const task = await repo.claimTask();
  expect(task).toBeTruthy();
  await repo.insertIfAbsent('processing_tasks', { ...task!, status: 'PENDING', attempts: 0 });
  expect((await repo.get('processing_tasks', task!.id))?.status).toBe('RUNNING');
  await repo.finishTask({ ...task!, status: 'DONE', leaseUntil: null });
  await work(repo, 30);
  expect((await repo.get('search_runs', a.id))?.status).toBe('COMPLETE');
});
it('simultaneous tailoring cannot create duplicate drafts or charges', async () => {
  const settings = await getSettings(repo),
    job = (await repo.list('jobs')).find((j) => j.title === 'Mitarbeiterin Verpackung')!,
    master = (await repo.list('cv_versions')).find((c) => c.master && c.country === 'CH')!;
  const result = await Promise.allSettled([
    tailorCV(repo, settings, job, master),
    tailorCV(repo, settings, job, master),
  ]);
  expect(result.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  const cv = result.find((r) => r.status === 'fulfilled');
  if (cv?.status !== 'fulfilled') throw new Error('Missing draft');
  expect((await tailorCV(repo, settings, job, master)).id).toBe(cv.value.id);
  expect((await repo.list('usage_events')).filter((u) => u.model === 'draft-counter')).toHaveLength(
    1,
  );
  expect((await repo.list('job_applications')).find((a) => a.jobId === job.id)?.status).toBe(
    'APPLIED',
  );
});
it('failed CV work retries three times, preserves jobs and yields a stored PARTIAL report', async () => {
  const run = {
    ...row(ws),
    kind: 'MANUAL' as const,
    key: 'retry',
    status: 'RUNNING' as const,
    discovered: 0,
    duplicates: 0,
    errors: [],
    completedAt: null,
  };
  await repo.save('search_runs', run);
  const job = (await repo.list('jobs'))[1],
    master = (await repo.list('cv_versions')).find((c) => c.country === 'PL')!;
  let task: Task = {
    ...row(ws),
    runId: run.id,
    kind: 'CV',
    payload: { jobId: job.id, cvId: master.id },
    status: 'PENDING',
    attempts: 0,
    availableAt: new Date().toISOString(),
    leaseUntil: null,
    leaseToken: null,
    error: null,
  };
  await repo.save('processing_tasks', task);
  for (let attempt = 1; attempt <= 3; attempt++) {
    await work(repo, 1);
    task = (await repo.get('processing_tasks', task.id))!;
    expect(task.attempts).toBe(attempt);
    if (attempt < 3)
      await repo.save('processing_tasks', { ...task, availableAt: new Date(0).toISOString() });
  }
  expect(task.status).toBe('FAILED');
  await repo.save('processing_tasks', {
    ...row(ws),
    runId: run.id,
    kind: 'REPORT',
    payload: {},
    status: 'PENDING',
    attempts: 0,
    availableAt: new Date(0).toISOString(),
    leaseUntil: null,
    leaseToken: null,
    error: null,
  });
  await work(repo, 1);
  expect((await repo.get('search_runs', run.id))?.status).toBe('PARTIAL');
  expect((await repo.list('daily_reports')).some((r) => r.runId === run.id)).toBe(true);
  expect(await repo.list('jobs')).toHaveLength(15);
});
it('empty report uses exact requested text; disabled or failed notifications preserve reports', async () => {
  expect(buildReport([], '2026-10-11')).toBe(
    'No worthwhile new vacancies found in the last 24 hours.',
  );
  const report = (await repo.list('daily_reports'))[0];
  expect(await notifyAfterSave(report)).toEqual({ sent: false, disabled: true });
  expect(
    await notifyAfterSave(report, {
      notify: async () => {
        throw new Error('provider failure');
      },
    }),
  ).toEqual({ sent: false, disabled: false });
  expect(await repo.get('daily_reports', report.id)).toBeTruthy();
});
it('negative feedback caps rankings and never invents an expired HTTP result', async () => {
  const job = (await repo.list('jobs'))[1];
  expect(feedbackRanking(job, 'GERMAN').score).toBeLessThan(7);
  expect(feedbackRanking(job, 'EXPIRED').recommendation).toBe('SKIP');
  expect(feedbackRanking(job, 'EXPIRED').active).toBe(job.active);
});
it('new board hints use recognized public URL hosts, require later verification', () => {
  expect(boardHint('https://jobs.lever.co/acme/abc')).toEqual({ provider: 'lever', board: 'acme' });
  expect(boardHint('https://jobs.ashbyhq.com/acme/abc')).toEqual({
    provider: 'ashby',
    board: 'acme',
  });
  expect(boardHint('https://job-boards.greenhouse.io/acme/jobs/1')).toEqual({
    provider: 'greenhouse',
    board: 'acme',
  });
  expect(boardHint('https://careers.smartrecruiters.com/Acme')).toEqual({
    provider: 'smartrecruiters',
    board: 'Acme',
  });
  expect(boardHint('https://attacker.invalid/acme')).toEqual({
    provider: 'unsupported',
    board: null,
  });
  expect(() => boardHint('javascript:alert(1)')).toThrow();
  expect(coverageQueries()).toHaveLength(4);
});

it('find and count filter rows by JSON fields, lists and lower bounds', async () => {
  const jobs = await repo.list('jobs');
  const [first, second] = jobs;
  expect((await repo.find('jobs', { canonicalUrl: first.canonicalUrl })).map((j) => j.id)).toEqual([
    first.id,
  ]);
  expect(
    (await repo.find('jobs', { id: [first.id, second.id, randomUUID()] })).map((j) => j.id).sort(),
  ).toEqual([first.id, second.id].sort());
  expect(await repo.find('jobs', { id: [] })).toEqual([]);
  expect(await repo.count('jobs', { firstSeenAt: { gte: '1970-01-01T00:00:00.000Z' } })).toBe(
    jobs.length,
  );
  expect(await repo.count('jobs', { firstSeenAt: { gte: '9999-01-01T00:00:00.000Z' } })).toBe(0);
  expect(await new Repository(randomUUID(), null).find('jobs', {})).toEqual([]);
});

it('Supabase reads page past max_rows and split long IN lists', async () => {
  const rows = Array.from({ length: 2500 }, (_, i) => ({
    id: String(i).padStart(5, '0'),
    workspace_id: ws,
    created_at: 'c',
    updated_at: 'u',
    data: { title: 't' + i },
  }));
  const calls: { in?: number; range: [number, number] }[] = [];
  const query = (state: { inValues?: string[] } = {}) => {
    const q = {
      select: () => q,
      eq: () => q,
      in: (_: string, values: string[]) => query({ inValues: values }),
      order: () => q,
      range: async (from: number, to: number) => {
        calls.push({ in: state.inValues?.length, range: [from, to] });
        const pool = state.inValues ? rows.filter((r) => state.inValues!.includes(r.id)) : rows;
        return { data: pool.slice(from, Math.min(to + 1, from + 1000)), error: null };
      },
    };
    return q;
  };
  const db = { from: () => query() } as unknown as ConstructorParameters<typeof Repository>[1];
  const remote = new Repository(ws, db);
  const all = await remote.list('jobs');
  expect(all).toHaveLength(2500);
  expect(all[1234].title).toBe('t1234');
  expect(calls.map((c) => c.range[0])).toEqual([0, 1000, 2000]);
  calls.length = 0;
  const ids = rows.slice(0, 120).map((r) => r.id);
  expect(await remote.find('jobs', { id: ids })).toHaveLength(120);
  expect(calls.map((c) => c.in)).toEqual([50, 50, 20]);
});
