import 'server-only';
import { Repository } from './repository';
import { getSettings, seedDemo } from './seed';
import { requireMember } from './auth';
import { demoMode, allowlist } from './config';
export async function loadData() {
  const member = await requireMember();
  const repo = new Repository(member.workspaceId, member.db);
  if (demoMode()) await seedDemo(repo);
  return snapshot(repo, member.role);
}
export async function snapshot(repo: Repository, role: 'admin' | 'member') {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const weekAgo = new Date(now.getTime() - 7 * 86400000).toISOString();
  // The UI shows this month's costs and a seven-day chart; older history stays in the database.
  const usageSince = [today.slice(0, 7) + '-01T00:00:00.000Z', weekAgo].sort()[0];
  const [
    jobs,
    cvs,
    facts,
    applications,
    sources,
    runs,
    reports,
    usage,
    budgets,
    feedback,
    settings,
    activeTasks,
    failedTasks,
    passes,
    discoveries,
  ] = await Promise.all([
    repo.list('jobs'),
    repo.list('cv_versions'),
    repo.list('candidate_facts'),
    repo.list('job_applications'),
    repo.list('job_sources'),
    repo.list('search_runs'),
    repo.list('daily_reports'),
    repo.find('usage_events', { created_at: { gte: usageSince } }),
    repo.find('token_budget_ledger', { day: today }),
    repo.list('job_feedback'),
    getSettings(repo),
    repo.find('processing_tasks', { status: ['PENDING', 'RUNNING'] }),
    repo.find('processing_tasks', { status: 'FAILED', created_at: { gte: weekAgo } }),
    repo.list('job_evaluation_passes'),
    repo.list('source_discoveries'),
  ]);
  const tasks = [...activeTasks, ...failedTasks];
  return {
    now: now.toISOString(),
    jobs,
    cvs,
    facts,
    applications,
    sources,
    runs,
    reports,
    usage,
    budgets,
    feedback,
    settings,
    tasks,
    passes,
    discoveries,
    role,
    demo: demoMode(),
    memberCount: demoMode() ? 2 : allowlist().length,
    privacy: {
      keyMode:
        process.env.OPENAI_KEY_MODE === 'shared' ? ('shared' as const) : ('isolated' as const),
      publicSharing: process.env.PUBLIC_SHARING_CONFIRMED === 'true',
      enrollment: process.env.FREE_ENROLLMENT_CONFIRMED === 'true',
      freeTest: process.env.FREE_USAGE_TEST_CONFIRMED === 'true',
      privateOff: process.env.PRIVATE_SHARING_OFF_CONFIRMED === 'true',
      selectedProjects: process.env.ORG_SELECTED_PROJECTS_CONFIRMED === 'true',
    },
    models: {
      mini: process.env.OPENAI_PUBLIC_MINI_MODEL ?? 'gpt-5.4-mini',
      review: process.env.OPENAI_PUBLIC_REVIEW_MODEL ?? 'gpt-5.4',
      private: process.env.OPENAI_PRIVATE_MODEL ?? 'gpt-5.6-luna',
    },
  };
}
export type AppData = Awaited<ReturnType<typeof snapshot>>;
