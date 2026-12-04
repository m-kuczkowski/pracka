import { z } from 'zod';

export type LaunchCheck = {
  name: string;
  status: 'PASS' | 'BLOCKED' | 'UNVERIFIED';
  detail: string;
};
export function configurationChecks(env: NodeJS.ProcessEnv): LaunchCheck[] {
  const checks: LaunchCheck[] = [];
  const check = (name: string, ok: boolean, detail: string) =>
    checks.push({ name, status: ok ? 'PASS' : 'BLOCKED', detail: ok ? 'OK' : detail });
  check('DEMO_MODE', env.DEMO_MODE === 'false', 'Ustaw false dopiero dla prawdziwego środowiska.');
  for (const name of ['APP_BASE_URL', 'SUPABASE_URL']) {
    let valid = false;
    try {
      const url = new URL(env[name] ?? '');
      valid =
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
        url.pathname === '/' &&
        !url.search &&
        !url.hash;
    } catch {
      /* Missing/invalid URL. */
    }
    check(name, valid, 'Wymagany adres HTTPS bez danych logowania, ścieżki i parametrów.');
  }
  for (const name of [
    'SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'OPENAI_PUBLIC_ANALYSIS_API_KEY',
    'OPENAI_PRIVATE_CV_API_KEY',
    'BRAVE_SEARCH_API_KEY',
  ])
    check(name, !!env[name]?.trim(), 'Brak klucza. Wpisz go do .env.local lub sekretów Vercel.');
  check(
    'Supabase: oddzielne klucze',
    !!env.SUPABASE_ANON_KEY && env.SUPABASE_ANON_KEY !== env.SUPABASE_SERVICE_ROLE_KEY,
    'Klucz klienta i administracyjny muszą być różne.',
  );
  check(
    'OpenAI: tryb kluczy',
    !!env.OPENAI_PUBLIC_ANALYSIS_API_KEY &&
      (env.OPENAI_PUBLIC_ANALYSIS_API_KEY !== env.OPENAI_PRIVATE_CV_API_KEY ||
        env.OPENAI_KEY_MODE === 'shared'),
    'Osobne klucze lub jawny OPENAI_KEY_MODE=shared (sharing OFF, brak programu publicznych tokenów).',
  );
  check('WORKSPACE_ID', z.uuid().safeParse(env.WORKSPACE_ID).success, 'Wymagany poprawny UUID.');
  const ids = (env.WORKSPACE_ALLOWED_USER_IDS ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
  check(
    'Konta użytkowników',
    ids.length >= 1 &&
      ids.length <= 2 &&
      new Set(ids).size === ids.length &&
      ids.every((x) => z.uuid().safeParse(x).success),
    'Wymagany jeden lub dwa różne UUID użytkowników Supabase.',
  );
  check(
    'CRON_SECRET',
    (env.CRON_SECRET?.length ?? 0) >= 43,
    'Wygeneruj minimum 32 losowe bajty, np. npm run launch:prepare.',
  );
  const flags = [
    'PRIVATE_SHARING_OFF_CONFIRMED',
    'ORG_SELECTED_PROJECTS_CONFIRMED',
    ...(env.OPENAI_KEY_MODE === 'shared'
      ? []
      : ['PUBLIC_SHARING_CONFIRMED', 'FREE_ENROLLMENT_CONFIRMED', 'FREE_USAGE_TEST_CONFIRMED']),
  ];
  if (env.OPENAI_KEY_MODE === 'shared')
    check(
      'Wspólny projekt: sharing OFF',
      env.PUBLIC_SHARING_CONFIRMED !== 'true',
      'Wspólny projekt nie może udostępniać CV w publicznym programie.',
    );
  for (const name of flags)
    check(
      name,
      env[name] === 'true',
      'Potwierdź rzeczywiste ustawienie konta; nie ustawiaj w ciemno.',
    );
  return checks;
}
