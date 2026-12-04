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
    tasks,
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
    repo.list('usage_events'),
    repo.list('token_budget_ledger'),
    repo.list('job_feedback'),
    getSettings(repo),
    repo.list('processing_tasks'),
    repo.list('job_evaluation_passes'),
    repo.list('source_discoveries'),
  ]);
  return {
    now: new Date().toISOString(),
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
