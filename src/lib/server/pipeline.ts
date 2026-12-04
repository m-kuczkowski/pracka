import 'server-only';
import { z } from 'zod';
import { type Job, type Task, type Run, type Report, type Settings } from '../domain';
import { Repository, row, localTransaction } from './repository';
import { getSettings } from './seed';
import { demoMode, required } from './config';
import {
  DuplicateIndex,
  normalize,
  evaluate,
  feedbackRanking,
  cleanText,
  canonicalUrl,
  hash,
} from '../discovery/normalize';
import { listATSPage, hydrateJob, searchBrave, rotatedQueries } from '../discovery/adapters';
import { safeFetch, verifyLink } from '../discovery/http';
import { getCommute } from '../discovery/commute';
import { analyzeJob } from '../ai/clients';
import { AIExecutionError } from '../ai/errors';
import { reserve, settle, utcDay, freeConfirmed } from '../ai/budget';
import { tailorCV } from '../cv/service';
import { boardHint, coverageQueries } from '../discovery/coverage';
import { notifyAfterSave } from './notifications';
import { rateLimit } from './rate-limit';
import { AccessError } from './auth';
export class ProviderThrottle extends Error {
  constructor() {
    super('Limit tempa źródła — ponowienie za minutę');
  }
}
export function zurichDate(now = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Zurich',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
export async function enqueueRun(
  repo: Repository,
  kind: Run['kind'],
  idempotency?: string,
): Promise<Run> {
  const key = idempotency ?? `${kind}:${zurichDate()}:${Math.floor(Date.now() / 600000)}`;
  const value: Run = {
    ...row(repo.workspaceId),
    kind,
    key,
    status: 'QUEUED',
    discovered: 0,
    duplicates: 0,
    errors: [],
    completedAt: null,
  };
  let created = false,
    run = value;
  if (repo.client) {
    const { data, error } = await repo.client.rpc('create_run', {
      ws: repo.workspaceId,
      payload: value,
    });
    if (error) throw new Error('Nie można utworzyć wyszukiwania');
    run = {
      ...data.data,
      id: data.id,
      workspace_id: data.workspace_id,
      created_at: data.created_at,
      updated_at: data.updated_at,
    };
    created = run.id === value.id;
  } else {
    run = await localTransaction((s) => {
      const existing = s.search_runs.find(
        (x) =>
          x.workspace_id === repo.workspaceId &&
          (x.key === key || ['RUNNING', 'QUEUED'].includes(x.status)),
      );
      if (existing) return existing;
      s.search_runs.push(value);
      return value;
    });
    created = run.id === value.id;
  }
  // SOURCE tasks are seeded on each worker visit; deterministic IDs make interrupted initialization resumable.
  if (created) await initializeTasks(repo, run);
  return run;
}
function taskId(runId: string, key: string) {
  const h = hash(runId + ':' + key);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
async function addTask(
  repo: Repository,
  runId: string,
  kind: Task['kind'],
  payload: Task['payload'],
  key: string,
) {
  const id = taskId(runId, key);
  await repo.insertIfAbsent('processing_tasks', {
    ...row(repo.workspaceId),
    id,
    runId,
    kind,
    payload,
    status: 'PENDING',
    attempts: 0,
    availableAt: new Date().toISOString(),
    leaseUntil: null,
    leaseToken: null,
    error: null,
  });
}
async function initializeTasks(repo: Repository, run: Run) {
  const settings = await getSettings(repo);
  if (demoMode()) {
    await addTask(repo, run.id, 'SOURCE', { demo: 'true' }, 'demo');
  } else {
    const sources = await repo.list('job_sources');
    for (const source of sources.filter(
      (s) => s.enabled && s.verified && s.provider !== 'unsupported',
    )) {
      if (source.provider === 'brave') {
        const queries =
          run.kind === 'BACKFILL'
            ? [
                ...coverageQueries(),
                ...rotatedQueries(Math.floor(Date.now() / 86400000), settings.dailyQueries),
              ].slice(0, settings.dailyQueries)
            : rotatedQueries(Math.floor(Date.now() / 86400000), settings.dailyQueries);
        for (const query of queries)
          await addTask(
            repo,
            run.id,
            'SOURCE',
            { sourceId: source.id, query, days: run.kind === 'BACKFILL' ? '7' : '1' },
            source.id + query,
          );
      } else await addTask(repo, run.id, 'SOURCE', { sourceId: source.id }, source.id);
    }
  }
  await addTask(repo, run.id, 'REPORT', {}, 'report');
}
export async function duplicateCandidates(repo: Repository, jobs: Job[]) {
  if (!jobs.length) return new DuplicateIndex();
  const source = jobs[0].source;
  const lists = await Promise.all([
    repo.find('jobs', { source, sourceJobId: [...new Set(jobs.map((j) => j.sourceJobId))] }),
    repo.find('jobs', { canonicalUrl: [...new Set(jobs.map((j) => j.canonicalUrl))] }),
    repo.find('jobs', { contentHash: [...new Set(jobs.map((j) => j.contentHash))] }),
  ]);
  const unique = new Map(lists.flat().map((j) => [j.id, j]));
  return new DuplicateIndex(
    [...unique.values()].sort(
      (a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id),
    ),
  );
}
/** Stores a job or updates its earlier copy. Callers add the returned counts to the run. */
export async function ingest(
  repo: Repository,
  job: Job,
  sourceId: string,
  run: Run,
  index?: DuplicateIndex,
): Promise<{ discovered: number; duplicates: number }> {
  index ??= await duplicateCandidates(repo, [job]);
  const prior = index.find(job);
  if (prior) {
    if (prior.contentHash !== job.contentHash) {
      await repo.save('job_revisions', {
        ...row(repo.workspaceId),
        jobId: prior.id,
        hash: prior.contentHash,
        snapshot: prior,
      });
      job = {
        ...job,
        id: prior.id,
        created_at: prior.created_at,
        firstSeenAt: prior.firstSeenAt,
        freshness: 'UPDATED',
        commute: prior.commute,
      };
      await repo.save('jobs', job);
      await addTask(repo, run.id, 'JOB', { jobId: job.id }, job.id + job.contentHash);
    } else {
      await repo.save('jobs', {
        ...prior,
        lastSeenAt: job.lastSeenAt,
        freshness: 'PREVIOUSLY_SEEN',
      });
      if (!prior.lastCheckedAt || Date.parse(prior.lastCheckedAt) < Date.now() - 86400000)
        await addTask(repo, run.id, 'JOB', { jobId: prior.id }, 'recheck:' + prior.id + utcDay());
    }
  } else {
    await repo.save('jobs', job);
    await addTask(repo, run.id, 'JOB', { jobId: job.id }, job.id + job.contentHash);
  }
  await repo.save('raw_job_observations', {
    ...row(repo.workspaceId),
    sourceId,
    sourceJobId: job.sourceJobId,
    jobId: prior?.id ?? job.id,
    hash: job.contentHash,
  });
  if (!prior || prior.contentHash !== job.contentHash) index.add(job);
  return prior ? { discovered: 0, duplicates: 1 } : { discovered: 1, duplicates: 0 };
}
async function sourceTask(repo: Repository, task: Task, run: Run, settings: Settings) {
  if (task.payload.demo) {
    for (const j of await repo.list('jobs'))
      await addTask(repo, run.id, 'JOB', { jobId: j.id }, j.id + j.contentHash);
    return;
  }
  const source = await repo.get('job_sources', task.payload.sourceId);
  if (!source || !source.enabled || !source.verified) throw new Error('Źródło nieaktywne');
  try {
    await rateLimit(
      'provider:' + repo.workspaceId + ':' + source.provider + ':' + (source.board ?? 'search'),
      10,
    );
  } catch (e) {
    if (e instanceof AccessError && e.status === 429) throw new ProviderThrottle();
    throw e;
  }
  source.lastCheck = new Date().toISOString();
  try {
    if (source.provider === 'brave') {
      if (settings.paused || !settings.paidEnabled)
        throw new Error('Wyszukiwanie API jest wstrzymane lub płatne operacje są wyłączone');
      const reserved = await reserve(
        repo,
        'SEARCH',
        1,
        settings.searchCost,
        settings.dailyQueries,
        settings.monthlySearchUSD,
      );
      const results = await searchBrave(
        task.payload.query,
        Number(task.payload.days),
        required('BRAVE_SEARCH_API_KEY'),
      );
      await settle(repo, reserved, {
        ...row(repo.workspaceId),
        model: 'brave-web',
        project: 'SEARCH',
        requestId: reserved.id,
        input: 0,
        output: 0,
        reasoning: 0,
        total: 1,
        estimatedCost: settings.searchCost,
        freeExpected: false,
        providerBilledCost: null,
      });
      let count = 0;
      for (const result of results.results) {
        try {
          const url = canonicalUrl(result.url),
            id = taskId(repo.workspaceId, 'discovery:' + url),
            hint = boardHint(url),
            existing = await repo.get('source_discoveries', id);
          await repo.save('source_discoveries', {
            ...(existing ?? row(repo.workspaceId)),
            id,
            title: cleanText(result.title).slice(0, 500),
            url,
            snippet: cleanText(result.description).slice(0, 2000),
            query: task.payload.query,
            ...hint,
            status: existing?.status ?? 'NEW',
            lastSeenAt: new Date().toISOString(),
          });
          if (
            (process.env.PERMITTED_FETCH_HOSTS ?? '')
              .split(',')
              .map((h) => h.trim())
              .includes(new URL(url).hostname)
          ) {
            await addTask(repo, run.id, 'PAGE', { url, sourceId: source.id }, 'page:' + url);
            count++;
          }
        } catch {
          /* Unverified search links do not become scored recommendations. */
        }
      }
      source.jobsFound = count;
    } else {
      const page = await listATSPage(source, Number(task.payload.cursor ?? 0));
      source.jobsFound = (task.payload.cursor ? source.jobsFound : 0) + page.jobs.length;
      const jobs = page.jobs
        .map((data) => normalize(data, repo.workspaceId, source.name))
        .filter((job) => job.country === 'CH');
      const index = await duplicateCandidates(repo, jobs);
      const totals = { discovered: 0, duplicates: 0 };
      for (const job of jobs) {
        const r = await ingest(repo, job, source.id, run, index);
        totals.discovered += r.discovered;
        totals.duplicates += r.duplicates;
      }
      if (jobs.length) await repo.incrementRun(run.id, totals.discovered, totals.duplicates);
      if (page.next !== null && page.next < 10000)
        await addTask(
          repo,
          run.id,
          'SOURCE',
          { sourceId: source.id, cursor: String(page.next) },
          source.id + ':page:' + page.next,
        );
      else if (page.next !== null)
        throw new Error('Limit 10000 ofert źródła; przegląd pokrycia wymagany');
      if (page.next === null) {
        for (const job of (await repo.find('jobs', { source: source.name })).filter(
          (j) => j.lastSeenAt < run.created_at,
        )) {
          await repo.save('jobs', { ...job, active: 'UNKNOWN', freshness: 'UNKNOWN_STATUS' });
          await addTask(repo, run.id, 'JOB', { jobId: job.id }, 'recheck:' + job.id + utcDay());
        }
      }
    }
    source.lastSuccess = new Date().toISOString();
    source.status = 'HEALTHY';
    source.error = null;
    await repo.save('job_sources', source);
  } catch (e) {
    source.status = 'ERROR';
    source.error = safeError(e);
    await repo.save('job_sources', source);
    throw e;
  }
}
export async function permittedJobPage(url: string) {
  const hosts = (process.env.PERMITTED_FETCH_HOSTS ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean);
  const parsed = new URL(url);
  if (!hosts.includes(parsed.hostname)) return null;
  const robots = await safeFetch(parsed.origin + '/robots.txt', { hosts, maxBytes: 100000 });
  if (robots.status !== 200) return null;
  let active = false;
  for (const line of robots.body.split('\n')) {
    if (/^user-agent:/i.test(line)) active = /\*|JobPilot/i.test(line);
    if (active && /^disallow:/i.test(line)) {
      const disallow = line.split(':').slice(1).join(':').trim();
      if (disallow && parsed.pathname.startsWith(disallow.replace(/\*.*$/, ''))) return null;
    }
  }
  const r = await safeFetch(url, { hosts, maxBytes: 2000000 });
  if (r.status !== 200) return null;
  const blocks = [
    ...r.body.matchAll(
      /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
    ),
  ];
  for (const b of blocks) {
    try {
      const root = JSON.parse(b[1]);
      const candidates = Array.isArray(root) ? root : [root, ...(root['@graph'] ?? [])];
      for (const c of candidates) {
        if (c['@type'] !== 'JobPosting') continue;
        const data = z
          .object({
            title: z.string(),
            description: z.string(),
            datePosted: z.string().optional(),
            hiringOrganization: z.object({ name: z.string() }),
            jobLocation: z.union([
              z.object({
                address: z.object({
                  addressLocality: z.string(),
                  addressCountry: z.string().optional(),
                }),
              }),
              z.array(
                z.object({
                  address: z.object({
                    addressLocality: z.string(),
                    addressCountry: z.string().optional(),
                  }),
                }),
              ),
            ]),
          })
          .parse(c);
        const loc = Array.isArray(data.jobLocation) ? data.jobLocation[0] : data.jobLocation;
        return {
          id: url,
          title: data.title,
          description: cleanText(data.description),
          company: data.hiringOrganization.name,
          location: loc.address.addressLocality,
          country: loc.address.addressCountry?.toUpperCase(),
          url,
          publishedAt: data.datePosted,
        };
      }
    } catch {
      continue;
    }
  }
  return null;
}
async function jobTask(repo: Repository, task: Task, settings: Settings) {
  return repo.exclusive('job-eval:' + task.payload.jobId, () =>
    jobTaskLocked(repo, task, settings),
  );
}
async function jobTaskLocked(repo: Repository, task: Task, settings: Settings) {
  let job = await repo.get('jobs', task.payload.jobId);
  if (!job) return;
  if (!job.demo) {
    const source = (await repo.find('job_sources', { name: job.source }))[0];
    if (source && ['greenhouse', 'smartrecruiters'].includes(source.provider)) {
      const details = await hydrateJob(source, job.sourceJobId);
      if (details) {
        const updated = normalize(
          {
            id: job.sourceJobId,
            title: job.title,
            company: job.company,
            location: job.location,
            description: details.description,
            url: job.canonicalUrl,
            applyUrl: details.applyUrl ?? job.applicationUrl,
            country: job.country,
            publishedAt: details.publishedAt ?? job.publishedAt,
            updatedAt: details.updatedAt ?? job.sourceUpdatedAt,
          },
          repo.workspaceId,
          job.source,
        );
        job = {
          ...updated,
          id: job.id,
          created_at: job.created_at,
          firstSeenAt: job.firstSeenAt,
          lastSeenAt: job.lastSeenAt,
          freshness: job.freshness,
          commute: job.commute,
        };
      }
    }
  }
  job.linkStatus = job.demo ? 'VERIFIED' : await verifyLink(job.applicationUrl);
  job.active =
    job.linkStatus === 'EXPIRED' ? 'EXPIRED' : job.linkStatus === 'VERIFIED' ? 'ACTIVE' : 'UNKNOWN';
  job.lastCheckedAt = new Date().toISOString();
  if (job.active === 'EXPIRED') {
    await repo.save('jobs', { ...job, freshness: 'EXPIRED', recommendation: 'SKIP' });
    return;
  }
  if (
    !job.demo &&
    job.country === 'CH' &&
    (!job.commute ||
      job.commute.origin !== settings.origin ||
      Date.parse(job.commute.checkedAt) < Date.now() - 86400000)
  ) {
    const cached = (await repo.find('jobs', { location: job.location })).find(
      (j) =>
        j.location === job!.location &&
        j.commute?.origin === settings.origin &&
        Date.parse(j.commute.checkedAt) > Date.now() - 86400000,
    );
    try {
      job.commute = cached?.commute ?? (await getCommute(settings.origin, job.location));
    } catch {
      job.commute = null;
    }
  }
  const knownSkills = (await repo.list('candidate_facts'))
    .filter((f) => f.fact.verified && f.fact.kind === 'SKILL')
    .map((f) => f.fact.value);
  job = evaluate(job, settings, knownSkills);
  const baseline = job;
  const aiEnabled =
    !settings.paused &&
    (freeConfirmed() || settings.paidEnabled) &&
    !!process.env.OPENAI_PUBLIC_ANALYSIS_API_KEY &&
    (process.env.OPENAI_PUBLIC_ANALYSIS_API_KEY !== process.env.OPENAI_PRIVATE_CV_API_KEY ||
      process.env.OPENAI_KEY_MODE === 'shared');
  if (!job.demo && !aiEnabled) {
    job.risks.push('Ocena AI UNVERIFIED — przetwarzanie AI nieaktywne; ocena wyłącznie regułowa');
    job.confidence = Math.min(job.confidence, 60);
  }
  if (!job.demo && aiEnabled) {
    const existing = await repo.find('job_evaluation_passes', {
      jobId: job.id,
      hash: job.contentHash,
    });
    let first = existing.find(
      (p) => p.jobId === job!.id && p.hash === job!.contentHash && p.pass === 1,
    );
    if (!first) {
      const count = await reserve(repo, 'EVALUATIONS', 1, 0, settings.dailyEvaluations, 0);
      await settle(repo, count, {
        ...row(repo.workspaceId),
        model: 'evaluation-counter',
        project: 'PUBLIC',
        requestId: count.id,
        input: 0,
        output: 0,
        reasoning: 0,
        total: 1,
        estimatedCost: 0,
        freeExpected: false,
        providerBilledCost: null,
      });
      const result = await analyzeJob(repo, settings, job, 1);
      first = await repo.save('job_evaluation_passes', {
        ...row(repo.workspaceId),
        jobId: job.id,
        hash: job.contentHash,
        pass: 1,
        model: process.env.OPENAI_PUBLIC_MINI_MODEL ?? 'gpt-5.4-mini',
        result,
      });
    }
    const ai = first.result;
    job = evaluate(
      {
        ...job,
        german: ai.german === 'UNKNOWN' ? job.german : ai.german,
        english: ai.english,
        physical: ai.physical === 'UNKNOWN' ? job.physical : ai.physical,
        workloadMin: ai.workloadMin ?? job.workloadMin,
        workloadMax: ai.workloadMax ?? job.workloadMax,
        software: [...new Set([...job.software, ...ai.software])],
      },
      settings,
      knownSkills,
    );
    if (baseline.recommendation === 'SKIP') {
      job.score = Math.min(job.score, baseline.score);
      job.recommendation = 'SKIP';
      job.risks = [...baseline.risks, ...job.risks];
    }
    job.confidence = Math.min(job.confidence, ai.confidence);
    job.risks = [...new Set([...job.risks, ...ai.risks, ...ai.blocking])];
    job.missing = [...new Set([...job.missing, ...ai.missing])];
    if (ai.blocking.length) {
      job.score = Math.min(job.score, 2);
      job.recommendation = 'SKIP';
    }
    if (
      settings.secondPass &&
      (job.score >= 5 ||
        job.confidence < 60 ||
        parseInt(job.contentHash.slice(0, 2), 16) % 10 === 0)
    ) {
      try {
        const prior = existing.find(
          (p) => p.jobId === job!.id && p.hash === job!.contentHash && p.pass === 2,
        );
        const second = prior?.result ?? (await analyzeJob(repo, settings, job, 2));
        if (!prior)
          await repo.save('job_evaluation_passes', {
            ...row(repo.workspaceId),
            jobId: job.id,
            hash: job.contentHash,
            pass: 2,
            model: process.env.OPENAI_PUBLIC_REVIEW_MODEL ?? 'gpt-5.4',
            result: second,
          });
        if (
          second.blocking.length ||
          second.german !== ai.german ||
          second.physical !== ai.physical
        ) {
          job.risks.push('Niezgodność niezależnych ocen AI — wymagany przegląd');
          job.score = Math.min(job.score, 6.9);
          job.recommendation = second.blocking.length ? 'SKIP' : 'BACKUP';
        }
      } catch {
        job.missing.push('Druga ocena AI pominięta — sprawdź budżet lub konfigurację');
      }
    }
  }
  const feedback = (await repo.find('job_feedback', { jobId: job.id })).sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  )[0];
  if (feedback) job = feedbackRanking(job, feedback.reason);
  await repo.save('jobs', job);
  if (
    settings.autoCV &&
    job.score >= settings.scoreThreshold &&
    job.confidence >= settings.confidenceThreshold &&
    settings.defaultCvId
  )
    await addTask(
      repo,
      task.runId,
      'CV',
      { jobId: job.id, cvId: settings.defaultCvId },
      'cv:' + job.id + job.contentHash,
    );
}
export function buildReport(jobs: Job[], date: string) {
  if (!jobs.some((j) => j.score >= 7))
    return 'No worthwhile new vacancies found in the last 24 hours.';
  const groups = [
    ['Najlepsze nowe oferty', jobs.filter((j) => j.score >= 7)],
    [
      'Praca biurowa / graphic design / e-commerce',
      jobs.filter(
        (j) =>
          ['DESIGN', 'MARKETING', 'OFFICE'].includes(j.category) && j.recommendation !== 'SKIP',
      ),
    ],
    [
      'Produkcja / logistyka / sklepy',
      jobs.filter(
        (j) =>
          ['PRODUCTION', 'LOGISTICS', 'RETAIL'].includes(j.category) && j.recommendation !== 'SKIP',
      ),
    ],
    ['Oferty warunkowe', jobs.filter((j) => j.recommendation === 'BACKUP')],
    ['Odrzucone oferty i powody', jobs.filter((j) => j.recommendation === 'SKIP')],
  ] as const;
  return (
    `NOWE OFERTY — ${date}\nNowe pasujące oferty z ostatnich 24 h: ${jobs.filter((j) => j.score >= 7).length}\n\n` +
    groups
      .map(
        ([heading, items]) =>
          heading +
          '\n' +
          items
            .map(
              (j) =>
                `${j.company} · ${j.title}\n${j.location} · ${j.workloadMax ?? 'UNKNOWN'}% · zmiany: ${j.shifts ?? 'UNKNOWN'}\nDE: ${j.german} · EN: ${j.english} · pozwolenie: ${j.permitRisk ? 'RYZYKO' : 'brak potwierdzonego wymagania'} · obciążenie: ${j.physical}\nDojazd: ${j.commute?.minutes ? j.commute.minutes + ' min (planer; zgodność zmian niepotwierdzona)' : 'UNKNOWN'}\nPublikacja: ${j.publishedAt ?? 'UNKNOWN'} · odkrycie: ${j.firstSeenAt} · płaca: ${j.salary ?? 'UNKNOWN'}\nZalety: ${j.strengths.join('; ') || 'do sprawdzenia'}\nRyzyka: ${j.risks.join('; ') || 'brak wykrytych'}\n${j.recommendation} · ${j.score}/10 · pewność ${j.confidence}%\n${j.demo ? 'DEMO — link fikcyjny' : j.applicationUrl}`,
            )
            .join('\n\n'),
      )
      .join('\n\n') +
    '\n\nDZISIEJSZY PRIORYTET\nZweryfikuj najlepszą ofertę i zatwierdź CV przed aplikacją.'
  );
}
async function reportTask(repo: Repository, task: Task, run: Run) {
  const other = (await repo.find('processing_tasks', { runId: run.id })).filter(
    (t) => t.id !== task.id,
  );
  if (other.some((t) => t.status === 'PENDING' || t.status === 'RUNNING')) {
    task.status = 'PENDING';
    task.attempts = 0;
    task.availableAt = new Date(Date.now() + 1000).toISOString();
    return;
  }
  // Jobs first seen in the last 24 h can only appear in reports created since then.
  const since = new Date(Date.now() - 86400000).toISOString();
  const reported = new Set(
    (await repo.find('daily_reports', { created_at: { gte: since } })).flatMap((r) => r.jobIds),
  );
  const jobs = (await repo.find('jobs', { firstSeenAt: { gte: since } })).filter(
    (j) =>
      !reported.has(j.id) &&
      j.active !== 'EXPIRED' &&
      Date.parse(j.firstSeenAt) > Date.now() - 86400000,
  );
  const reportId = taskId(run.id, 'report-result');
  const report: Report = {
    ...row(repo.workspaceId),
    id: reportId,
    runId: run.id,
    date: zurichDate(),
    jobIds: jobs.map((j) => j.id),
    text: buildReport(jobs, zurichDate()),
  };
  await repo.save('daily_reports', report);
  await notifyAfterSave(report);
  run.status = other.some((t) => t.status === 'FAILED') ? 'PARTIAL' : 'COMPLETE';
  run.completedAt = new Date().toISOString();
  run.errors = [
    ...new Set(other.filter((t) => t.status === 'FAILED').map((t) => t.error ?? 'Błąd zadania')),
  ];
  await repo.save('search_runs', run);
}
export function safeError(error: unknown) {
  return error instanceof Error
    ? /key|token|credential|authorization/i.test(error.message)
      ? 'Błąd konfiguracji dostawcy'
      : error.message.slice(0, 180).replace(/https?:\/\/\S+/g, '[URL]')
    : 'Błąd przetwarzania';
}
export async function work(repo: Repository, maxTasks = 4) {
  for (const run of await repo.find('search_runs', { status: 'QUEUED' })) {
    await initializeTasks(repo, run);
    await repo.save('search_runs', { ...run, status: 'RUNNING' });
  }
  let processed = 0;
  const settings = await getSettings(repo);
  for (let i = 0; i < maxTasks; i++) {
    const task = await repo.claimTask();
    if (!task) break;
    const run = await repo.get('search_runs', task.runId);
    if (!run) {
      task.status = 'FAILED';
      task.error = 'Brak wyszukiwania';
      await repo.finishTask(task);
      continue;
    }
    try {
      if (task.kind === 'SOURCE') {
        await sourceTask(repo, task, run, settings);
      }
      if (task.kind === 'PAGE') {
        const source = await repo.get('job_sources', task.payload.sourceId);
        if (!source || !source.enabled) throw new Error('Źródło nieaktywne');
        const raw = await permittedJobPage(task.payload.url);
        if (!raw)
          throw new Error('Niepotwierdzona pełna treść JobPosting lub brak pozwolenia na pobranie');
        const job = normalize(raw, repo.workspaceId, source.name);
        if (job.country === 'CH') {
          const r = await ingest(repo, job, source.id, run);
          await repo.incrementRun(run.id, r.discovered, r.duplicates);
        }
      }
      if (task.kind === 'JOB') await jobTask(repo, task, settings);
      if (task.kind === 'CV') {
        const job = await repo.get('jobs', task.payload.jobId),
          master = await repo.get('cv_versions', task.payload.cvId);
        if (job && master) await tailorCV(repo, settings, job, master);
      }
      if (task.kind === 'REPORT') await reportTask(repo, task, run);
      if (task.status === 'RUNNING') task.status = 'DONE';
      task.error = null;
    } catch (e) {
      task.error = safeError(e);
      if (e instanceof ProviderThrottle) task.attempts = Math.max(0, task.attempts - 1);
      task.status = e instanceof AIExecutionError || task.attempts >= 3 ? 'FAILED' : 'PENDING';
      task.availableAt = new Date(
        Date.now() +
          (e instanceof ProviderThrottle ? 60000 : Math.min(300000, 1000 * 2 ** task.attempts)),
      ).toISOString();
    }
    task.leaseUntil = null;
    await repo.finishTask(task);
    processed++;
  }
  return {
    processed,
    pending: await repo.count('processing_tasks', { status: ['PENDING', 'RUNNING'] }),
  };
}
