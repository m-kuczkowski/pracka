import { expect, it } from 'vitest';
import { configurationChecks } from '../src/lib/server/readiness';

function configured(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: 'production',
    DEMO_MODE: 'false',
    APP_BASE_URL: 'https://jobpilot.example',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_ANON_KEY: 'anon-example',
    SUPABASE_SERVICE_ROLE_KEY: 'private-service-secret',
    OPENAI_PUBLIC_ANALYSIS_API_KEY: 'public-ai-secret',
    OPENAI_PRIVATE_CV_API_KEY: 'private-ai-secret',
    BRAVE_SEARCH_API_KEY: 'brave-secret',
    WORKSPACE_ID: '10000000-0000-4000-8000-000000000001',
    WORKSPACE_ALLOWED_USER_IDS:
      '20000000-0000-4000-8000-000000000001,20000000-0000-4000-8000-000000000002',
    CRON_SECRET: 'x'.repeat(43),
    PRIVATE_SHARING_OFF_CONFIRMED: 'true',
    ORG_SELECTED_PROJECTS_CONFIRMED: 'true',
    PUBLIC_SHARING_CONFIRMED: 'true',
    FREE_ENROLLMENT_CONFIRMED: 'true',
    FREE_USAGE_TEST_CONFIRMED: 'true',
  };
}
it('blocks a production configuration that would reuse privileged or private credentials', () => {
  const env = configured();
  env.SUPABASE_ANON_KEY = env.SUPABASE_SERVICE_ROLE_KEY;
  env.OPENAI_PRIVATE_CV_API_KEY = env.OPENAI_PUBLIC_ANALYSIS_API_KEY;
  const failures = configurationChecks(env).filter((c) => c.status === 'BLOCKED');
  expect(failures.map((c) => c.name)).toEqual([
    'Supabase: oddzielne klucze',
    'OpenAI: tryb kluczy',
  ]);
  for (const secret of [env.SUPABASE_SERVICE_ROLE_KEY!, env.OPENAI_PUBLIC_ANALYSIS_API_KEY!])
    expect(JSON.stringify(failures)).not.toContain(secret);
});
it('blocks malformed UUIDs, duplicate accounts and remote DEMO before launch', () => {
  const env = configured();
  env.DEMO_MODE = 'true';
  env.WORKSPACE_ID = '-'.repeat(36);
  env.WORKSPACE_ALLOWED_USER_IDS =
    '20000000-0000-4000-8000-000000000001,20000000-0000-4000-8000-000000000001';
  expect(
    configurationChecks(env)
      .filter((c) => c.status === 'BLOCKED')
      .map((c) => c.name),
  ).toEqual(['DEMO_MODE', 'WORKSPACE_ID', 'Konta użytkowników']);
});
it('rejects credentials embedded in the base URL and unconfirmed privacy controls', () => {
  const env = configured();
  env.APP_BASE_URL = 'https://user:secret@jobpilot.example';
  env.PRIVATE_SHARING_OFF_CONFIRMED = 'false';
  expect(
    configurationChecks(env)
      .filter((c) => c.status === 'BLOCKED')
      .map((c) => c.name),
  ).toEqual(['APP_BASE_URL', 'PRIVATE_SHARING_OFF_CONFIRMED']);
});
