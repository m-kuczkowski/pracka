import path from 'node:path';
import { agentSchema, ReviewError } from './store';
import { discoverWorkspace, reviewBackend, setupSupabase } from './backend';
import { selfTest } from './selftest';
import { ensureEnvFile, readEnvFile, setEnvValues } from './envfile';

type Env = Record<string, string | undefined>;
export type InitOptions = {
  cwd: string;
  /** Process environment; values written to .env are also set here. */
  env: Env;
  agent?: string;
  service: boolean;
  log: (line: string) => void;
  installService: () => Promise<void>;
};

/**
 * One-command setup an agent can run on a new computer. Stops with a clear request when the
 * user has to provide Supabase keys; never prints secret values.
 */
export async function init(o: InitOptions): Promise<boolean> {
  const envPath = path.join(o.cwd, '.env');
  if (await ensureEnvFile(envPath, path.join(o.cwd, '.env.example')))
    o.log('Utworzono .env z szablonu (plik jest w .gitignore).');
  const fromFile = await readEnvFile(envPath);
  for (const [k, v] of Object.entries(fromFile)) if (!o.env[k] && v) o.env[k] = v;
  const write = async (values: Record<string, string>) => {
    await setEnvValues(envPath, values);
    Object.assign(o.env, values);
  };

  if (o.agent) {
    const agent = agentSchema.parse(o.agent);
    if (o.env.REVIEW_AGENT !== agent) {
      if (o.env.REVIEW_AGENT) o.log(`Zmieniono REVIEW_AGENT z ${o.env.REVIEW_AGENT} na ${agent}.`);
      await write({ REVIEW_AGENT: agent });
    }
  }
  if (!o.env.REVIEW_AGENT)
    throw new ReviewError(
      'Podaj identyfikator agenta: npm run review -- init --agent codex|claude',
    );

  const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY'].filter((k) => !o.env[k]);
  if (missing.length) {
    o.log('STOP — potrzebne dane od użytkownika. Poproś o wpisanie do pliku .env (nie do czatu):');
    if (missing.includes('SUPABASE_URL'))
      o.log('  SUPABASE_URL — Supabase: Connect lub Project Settings → Data API → Project URL');
    if (missing.includes('SUPABASE_SERVICE_ROLE_KEY'))
      o.log(
        '  SUPABASE_SERVICE_ROLE_KEY — Supabase: Project Settings → API Keys → Secret key (sb_secret_…)',
      );
    o.log('Te same wartości co na drugim komputerze. Potem uruchom init ponownie.');
    return false;
  }
  if (o.env.HTTPS_PROXY && !o.env.NODE_EXTRA_CA_CERTS)
    o.log(
      'Uwaga: wykryto proxy. Jeśli połączenie zgłosi błąd certyfikatu, dopisz do .env NODE_EXTRA_CA_CERTS=<pakiet PEM z certyfikatem głównym proxy>.',
    );

  if (!o.env.WORKSPACE_ID) {
    const ws = await discoverWorkspace(o.env);
    await write({ WORKSPACE_ID: ws.id });
    o.log(
      ws.created
        ? 'Pierwszy komputer: utworzono nowy WORKSPACE_ID.'
        : 'Użyto wspólnego WORKSPACE_ID z Supabase.',
    );
  }

  const setup = await setupSupabase(o.env);
  setup.lines.forEach(o.log);
  if (!setup.ok) return false;
  await selfTest(reviewBackend(o.env).backend, o.log);
  if (o.service && process.platform === 'darwin') await o.installService();
  o.log(
    `Gotowe. Agent ${o.env.REVIEW_AGENT} może pracować według docs/agents.md; strona przeglądu: http://127.0.0.1:${o.env.REVIEW_PORT ?? 4319}/`,
  );
  return true;
}
