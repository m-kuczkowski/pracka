import { mkdir, writeFile } from 'node:fs/promises';
import { serviceClient } from '../src/lib/server/auth';
import { demoMode, required } from '../src/lib/server/config';
import { Repository } from '../src/lib/server/repository';
import { enqueueRun, work, zurichDate } from '../src/lib/server/pipeline';
import { getSettings } from '../src/lib/server/seed';

if (demoMode()) throw new Error('Uruchom ten skrypt z DEMO_MODE=false.');
const repo = new Repository(required('WORKSPACE_ID'), serviceClient());
const settings = await getSettings(repo);
if (!settings.paused || settings.paidEnabled || settings.autoCV)
  throw new Error('Pierwszy test wymaga paused=true, paidEnabled=false i autoCV=false.');
const sources = await repo.list('job_sources');
if (sources.some((s) => s.enabled && s.name !== 'Scandit'))
  throw new Error('Pierwszy test wymaga wyłącznie publicznego źródła Scandit.');
const source = sources.find((s) => s.name === 'Scandit');
if (!source || source.provider !== 'greenhouse' || source.board !== 'scandit')
  throw new Error('Brak skonfigurowanego źródła Scandit/Greenhouse.');
await repo.save('job_sources', { ...source, enabled: true, verified: true });
const usageBefore = (await repo.list('usage_events')).length;
const run = await enqueueRun(repo, 'MANUAL', 'launch:scandit:' + zurichDate());
for (let i = 0; i < 30; i++) {
  await work(repo, 4);
  const current = await repo.get('search_runs', run.id);
  if (current && ['COMPLETE', 'PARTIAL', 'FAILED'].includes(current.status)) break;
  await new Promise((resolve) => setTimeout(resolve, 1100));
}
const finished = await repo.get('search_runs', run.id);
const jobs = await repo.list('jobs');
const reports = (await repo.list('daily_reports')).filter((r) => r.runId === run.id);
const tasks = (await repo.list('processing_tasks')).filter((t) => t.runId === run.id);
const proof = {
  checkedAt: new Date().toISOString(),
  environment: 'hosted Supabase; public ATS; AI/Brave/CV disabled',
  run: finished,
  reports: reports.length,
  tasks: tasks.map((t) => ({ kind: t.kind, status: t.status, error: t.error })),
  usageEventsAdded: (await repo.list('usage_events')).length - usageBefore,
  jobs: jobs.map((j) => ({
    title: j.title,
    location: j.location,
    demo: j.demo,
    score: j.score,
    linkStatus: j.linkStatus,
  })),
};
await mkdir('.data', { recursive: true });
await writeFile('.data/live-launch-proof.json', JSON.stringify(proof, null, 2), { mode: 0o600 });
console.log(
  JSON.stringify({
    status: finished?.status,
    jobs: jobs.length,
    reports: reports.length,
    usageEventsAdded: proof.usageEventsAdded,
    taskErrors: tasks.filter((t) => t.error).map((t) => t.error),
  }),
);
if (
  finished?.status !== 'COMPLETE' ||
  reports.length !== 1 ||
  proof.usageEventsAdded !== 0 ||
  jobs.some((j) => j.demo)
)
  process.exitCode = 1;
