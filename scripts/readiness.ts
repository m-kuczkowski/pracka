import { mkdir, writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import { configurationChecks } from '../src/lib/server/readiness';
import { tableNames } from '../src/lib/server/repository';
const env = process.env;
const checks = configurationChecks(env);
async function verify(name: string, fn: () => Promise<boolean>) {
  try {
    const ok = await fn();
    checks.push({
      name,
      status: ok ? 'PASS' : 'BLOCKED',
      detail: ok ? 'OK' : 'Kontrola nie przeszła.',
    });
  } catch {
    checks.push({
      name,
      status: 'BLOCKED',
      detail:
        'Brak dostępu, błędna konfiguracja lub błąd sieci. Szczegóły dostawcy nie są zapisywane.',
    });
  }
}
const live = process.argv.includes('--live');
const passed = (name: string) => checks.some((c) => c.name === name && c.status === 'PASS');
if (live && passed('SUPABASE_URL') && passed('SUPABASE_SERVICE_ROLE_KEY')) {
  const fetchWithTimeout: typeof fetch = (input, init) =>
    fetch(input, { ...init, signal: AbortSignal.timeout(15000) });
  const db = createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: fetchWithTimeout },
  });
  for (const table of ['workspaces', ...tableNames])
    await verify(
      'Tabela: ' + table,
      async () =>
        !(await db.from(table).select('id', { head: true, count: 'exact' }).limit(1)).error,
    );
  await verify(
    'Tabela: workspace_members',
    async () =>
      !(await db.from('workspace_members').select('user_id', { head: true }).limit(1)).error,
  );
  if (passed('WORKSPACE_ID') && passed('Konta użytkowników')) {
    const ids = env.WORKSPACE_ALLOWED_USER_IDS!.split(',').map((x) => x.trim());
    await verify('Przestrzeń i role kont', async () => {
      const { data, error } = await db
        .from('workspace_members')
        .select('user_id,role,approved')
        .eq('workspace_id', env.WORKSPACE_ID!);
      return (
        !error &&
        data?.length === ids.length &&
        ids.every((id, i) =>
          data.some(
            (m) => m.user_id === id && m.approved && m.role === (i === 0 ? 'admin' : 'member'),
          ),
        )
      );
    });
    for (const [index, id] of ids.entries())
      await verify('Auth: konto ' + (index + 1), async () => {
        const { data, error } = await db.auth.admin.getUserById(id);
        return !error && data.user?.id === id && !!data.user.email_confirmed_at;
      });
    await verify('Ustawienia przestrzeni', async () => {
      const { data, error } = await db
        .from('workspace_settings')
        .select('data')
        .eq('workspace_id', env.WORKSPACE_ID!)
        .single();
      return !error && !!data?.data?.value;
    });
  }
  await verify('Prywatny bucket CV', async () => {
    const { data, error } = await db.storage.getBucket('private-cvs');
    return (
      !error &&
      !!data &&
      data.public === false &&
      data.file_size_limit === 3 * 1024 * 1024 &&
      [
        'application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ].every((m) => data.allowed_mime_types?.includes(m))
    );
  });
  if (passed('SUPABASE_ANON_KEY') && passed('Supabase: oddzielne klucze')) {
    const anon = createClient(env.SUPABASE_URL!, env.SUPABASE_ANON_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: fetchWithTimeout },
    });
    for (const table of ['workspaces', 'workspace_members', ...tableNames])
      await verify('Anonimowy dostęp: ' + table, async () => {
        const { data, error, status } = await anon.from(table).select('*').limit(1);
        return (
          (!error && data?.length === 0) || (error?.code === '42501' && [401, 403].includes(status))
        );
      });
  }
}
if (live) {
  for (const [project, keyName, models] of [
    [
      'PUBLIC',
      'OPENAI_PUBLIC_ANALYSIS_API_KEY',
      [env.OPENAI_PUBLIC_MINI_MODEL ?? 'gpt-5.4-mini', env.OPENAI_PUBLIC_REVIEW_MODEL ?? 'gpt-5.4'],
    ],
    ['PRIVATE', 'OPENAI_PRIVATE_CV_API_KEY', [env.OPENAI_PRIVATE_MODEL ?? 'gpt-5.6-luna']],
  ] as const)
    if (passed(keyName)) {
      const client = new OpenAI({ apiKey: env[keyName], maxRetries: 0, timeout: 15000 });
      for (const model of models)
        await verify(
          'Model: ' + project + '/' + model,
          async () => (await client.models.retrieve(model)).id === model,
        );
    }
  if (passed('APP_BASE_URL'))
    for (const path of [
      '/api/data',
      '/api/cron',
      '/api/download/00000000-0000-4000-8000-000000000000',
    ])
      await verify('HTTP bez logowania: ' + path, async () => {
        const response = await fetch(new URL(path, env.APP_BASE_URL), {
          redirect: 'manual',
          signal: AbortSignal.timeout(15000),
        });
        return [401, 403].includes(response.status);
      });
}
for (const detail of [
  'Hosted SQL: RLS, uprawnienia RPC i triggery — wykonaj supabase/verify-launch.sql.',
  'Supabase Auth: polityka rejestracji, SMTP, zaproszenia i reset hasła.',
  env.OPENAI_KEY_MODE === 'shared'
    ? 'Wspólny projekt OpenAI: sharing OFF oraz naliczanie — kontrola w panelu.'
    : 'Dwa osobne projekty OpenAI oraz ustawienia sharing i naliczania — kontrola w panelu.',
  'Brave: autoryzacja i rzeczywisty wynik — test może zużyć płatne zapytanie.',
  'Logowanie zatwierdzonych osób, odmowa outsidera, własne CV i test DOCX/PDF.',
  'Harmonogram i pełny poranny run na hostingu.',
])
  checks.push({ name: 'Odbiór', status: 'UNVERIFIED', detail });
const report = {
  checkedAt: new Date().toISOString(),
  mode: live ? 'READ_ONLY_LIVE' : 'CONFIG_ONLY',
  checks,
  ready: false,
  note: 'PASS nie zastępuje pełnego odbioru; skrypt nie generuje AI, nie wysyła e-maili i nie aktywuje harmonogramu.',
};
await mkdir('.data', { recursive: true, mode: 0o700 });
await writeFile('.data/launch-readiness.json', JSON.stringify(report, null, 2), { mode: 0o600 });
for (const c of checks) console.log(`[${c.status}] ${c.name}: ${c.detail}`);
console.log('Raport bez kluczy i treści CV: .data/launch-readiness.json');
process.exitCode = checks.some((c) => c.status === 'BLOCKED') ? 1 : 0;
