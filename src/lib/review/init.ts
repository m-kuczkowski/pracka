import path from 'node:path';
import { agentSchema, ReviewError } from './store';
import { reviewBackend } from './backend';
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
 * One-command setup an agent can run on a new computer. Needs no keys or network.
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

  const { backend, label } = reviewBackend(o.env, o.cwd);
  const items = await backend.list();
  o.log(`Dane panelu: ${label} (wpisów: ${items.length}).`);
  if (!items.length)
    o.log(
      'UWAGA: panel jest pusty. Dla nowej osoby to prawidłowe (docs/handover/00-nowa-osoba.md). Jeśli praca trwała na innym komputerze, najpierw rozpakuj prywatny ZIP w katalogu repozytorium, żeby nie wysłać ofert drugi raz.',
    );
  await selfTest(backend, o.log);
  if (o.service && process.platform === 'darwin') await o.installService();
  o.log(
    `Gotowe. Agent ${o.env.REVIEW_AGENT} może pracować według docs/handover; strona przeglądu: http://127.0.0.1:${o.env.REVIEW_PORT ?? 4319}/${o.service ? '' : ' (usługa niezainstalowana: uruchom `npm run review`)'}`,
  );
  return true;
}
