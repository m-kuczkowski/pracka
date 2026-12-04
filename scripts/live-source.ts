import { listATS } from '../src/lib/discovery/adapters';
import { row, Repository, localTransaction, tableNames } from '../src/lib/server/repository';
import { randomUUID } from 'node:crypto';
import { normalize, evaluate } from '../src/lib/discovery/normalize';
import { ingest } from '../src/lib/server/pipeline';
import { verifyLink } from '../src/lib/discovery/http';
import { defaultSettings } from '../src/lib/domain';
import type { Source } from '../src/lib/domain';
import { writeFile, mkdir } from 'node:fs/promises';
const source: Source = {
  ...row('00000000-0000-4000-8000-000000000001'),
  name: 'Scandit',
  provider: 'greenhouse',
  board: 'scandit',
  careersUrl: 'https://www.scandit.com/careers/',
  enabled: false,
  verified: true,
  status: 'UNVERIFIED',
  lastSuccess: null,
  lastCheck: null,
  error: null,
  jobsFound: 0,
  industry: 'Technologia',
  location: 'Zürich',
};
const jobs = await listATS(source),
  ws = randomUUID(),
  repo = new Repository(ws, null);
const run = {
  ...row(ws),
  kind: 'MANUAL' as const,
  key: 'live-probe',
  status: 'RUNNING' as const,
  discovered: 0,
  duplicates: 0,
  errors: [],
  completedAt: null,
};
try {
  await repo.save('search_runs', run);
  const swiss = jobs.map((j) => normalize(j, ws, source.name)).filter((j) => j.country === 'CH');
  for (const job of swiss) {
    job.linkStatus = await verifyLink(job.applicationUrl);
    job.active =
      job.linkStatus === 'VERIFIED'
        ? 'ACTIVE'
        : job.linkStatus === 'EXPIRED'
          ? 'EXPIRED'
          : 'UNKNOWN';
    job.lastCheckedAt = new Date().toISOString();
    const assessed = evaluate(job, defaultSettings);
    await ingest(repo, assessed, source.id, run);
    await ingest(repo, assessed, source.id, run);
  }
  const persisted = await repo.list('jobs');
  if (persisted.length !== swiss.length) throw new Error('Live ingestion/dedup mismatch');
  await mkdir('docs', { recursive: true });
  await writeFile(
    'docs/live-source-verification.json',
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        provider: source.provider,
        board: source.board,
        endpoint: 'https://boards-api.greenhouse.io/v1/boards/scandit/jobs?content=true',
        count: jobs.length,
        verification:
          'Live HTTP → normalize → evaluate → isolated local repository → duplicate suppression. Hosted Supabase UNVERIFIED; probe rows removed afterwards.',
        ingestedSwissJobs: persisted.map((j) => ({
          sourceJobId: j.sourceJobId,
          title: j.title,
          location: j.location,
          url: j.applicationUrl,
          linkStatus: j.linkStatus,
          score: j.score,
          recommendation: j.recommendation,
          publishedAt: j.publishedAt,
          firstSeenAt: j.firstSeenAt,
          contentHash: j.contentHash,
        })),
        runCounts: await repo.get('search_runs', run.id),
        sample: jobs
          .slice(0, 2)
          .map((j) => ({ id: j.id, title: j.title, location: j.location, url: j.url })),
      },
      null,
      2,
    ),
  );
  console.log(
    'Greenhouse/scandit:',
    jobs.length,
    'publicznych ofert;',
    persisted.length,
    'CH zapisano i deduplikowano w odizolowanym magazynie lokalnym.',
  );
} finally {
  await localTransaction((s) => {
    for (const table of tableNames)
      (s[table] as { workspace_id: string }[]) = s[table].filter((r) => r.workspace_id !== ws);
  });
}
