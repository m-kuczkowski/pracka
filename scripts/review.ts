import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';
import { ZodError } from 'zod';
import {
  createReviewServer,
  isReviewServer,
  macNotification,
  watchNewCVs,
} from '../src/lib/review/server';
import { reviewBackend, setupSupabase } from '../src/lib/review/backend';
import { selfTest } from '../src/lib/review/selftest';
import { init } from '../src/lib/review/init';
import { option, packageFromArgs } from '../src/lib/review/cli';
import { SERVICE_LABEL, launchAgentPlist } from '../src/lib/review/service';
import {
  ReviewError,
  acknowledge,
  addPackage,
  agentSchema,
  latest,
  pendingDecisions,
  reservation,
  waitForDecisions,
  type ReservationAction,
} from '../src/lib/review/store';

const usage = `Użycie: npm run review -- <polecenie>
Konfiguracja (raz na komputer):
  init --agent codex|claude [--no-service]  wszystko naraz: .env, workspace, test, usługa
  setup                                  sprawdza konfigurację Supabase
  selftest                               pełny test obiegu (sprząta po sobie)
  install | uninstall                    strona zawsze pod http://127.0.0.1:4319 (usługa macOS)
Kandydatka:
  serve [--port 4319] [--no-open]        strona przeglądu CV (domyślne), otwiera przeglądarkę
Agent (identyfikator: --agent codex|claude albo REVIEW_AGENT w .env):
  reserve <ID>                           rezerwuje ofertę na 15 min (ponowienie odnawia)
  add <ID> --cv plik.pdf --company … --title … [--location …] [--url …] [--summary …]
      [--change …]… [--risk …]…          dodaje CV do przeglądu (albo: add pakiet.json)
  wait [--offer <ID>] [--timeout 1.5]    czeka na decyzję kandydatki (minuty), zwraca JSON
  pending                                decyzje do przeniesienia do arkusza (bez czekania)
  ack <ID> [wersja]                      arkusz zaktualizowany
  start <ID>                             zgoda na wysyłkę (tylko zaakceptowane CV)
  sent | unclear <ID>                    wynik wysyłki: potwierdzona / niejasna
  release <ID>                           zwalnia rezerwację przed wysyłką`;

function openBrowser(url: string) {
  const [cmd, args] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url]]
        : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref();
}
const port = (args: string[]) => Number(option(args, '--port') ?? process.env.REVIEW_PORT ?? 4319);

async function serve(args: string[]) {
  const url = `http://127.0.0.1:${port(args)}/`;
  const open = !args.includes('--no-open');
  if (await isReviewServer(port(args))) {
    console.log('Strona przeglądu już działa: ' + url);
    if (open) openBrowser(url);
    return;
  }
  const { backend, label } = reviewBackend();
  const { server } = createReviewServer(backend);
  server.listen(port(args), '127.0.0.1', () => {
    console.log(`Przegląd CV: ${url}  [${label}]  (Ctrl+C kończy)`);
    if (open) openBrowser(url);
  });
  if (process.env.REVIEW_NOTIFY !== 'false') watchNewCVs(backend, macNotification);
}

const plistPath = () => path.join(homedir(), 'Library', 'LaunchAgents', SERVICE_LABEL + '.plist');
async function install(args: string[]) {
  if (process.platform !== 'darwin') throw new ReviewError('Usługa jest dostępna tylko na macOS');
  reviewBackend();
  const repo = process.cwd();
  await mkdir(path.join(repo, '.data'), { recursive: true, mode: 0o700 });
  await mkdir(path.dirname(plistPath()), { recursive: true });
  await writeFile(
    plistPath(),
    launchAgentPlist({ node: process.execPath, repo, port: port(args), env: process.env }),
    { mode: 0o600 },
  );
  const domain = `gui/${process.getuid?.()}`;
  spawnSync('launchctl', ['bootout', `${domain}/${SERVICE_LABEL}`], { stdio: 'ignore' });
  const r = spawnSync('launchctl', ['bootstrap', domain, plistPath()], { encoding: 'utf8' });
  if (r.status !== 0) throw new ReviewError('launchctl: ' + (r.stderr || 'błąd instalacji').trim());
  const url = `http://127.0.0.1:${port(args)}/`;
  for (let i = 0; i < 20 && !(await isReviewServer(port(args))); i++)
    await new Promise((res) => setTimeout(res, 500));
  if (!(await isReviewServer(port(args))))
    throw new ReviewError('Usługa nie odpowiada — zobacz .data/review-service.log');
  console.log(`Usługa działa: ${url} (startuje z systemem; dziennik: .data/review-service.log)`);
  if (!args.includes('--no-open')) openBrowser(url);
}
async function uninstall() {
  spawnSync('launchctl', ['bootout', `gui/${process.getuid?.()}/${SERVICE_LABEL}`], {
    stdio: 'ignore',
  });
  await rm(plistPath(), { force: true });
  console.log('Usługa usunięta.');
}

async function main() {
  const [command = 'serve', ...args] = process.argv.slice(2);
  if (command === 'serve') return serve(args);
  if (['help', '--help', '-h'].includes(command)) return console.log(usage);
  if (command === 'install') return install(args);
  if (command === 'init') {
    const ok = await init({
      cwd: process.cwd(),
      env: process.env,
      agent: option(args, '--agent'),
      service: !args.includes('--no-service'),
      log: (line) => console.log(line),
      installService: () => install(['--no-open', ...args]),
    });
    if (!ok) process.exitCode = 1;
    return;
  }
  if (command === 'uninstall') return uninstall();
  if (command === 'setup') {
    const result = await setupSupabase();
    result.lines.forEach((l) => console.log(l));
    if (!result.ok) process.exitCode = 1;
    return;
  }
  if (command === 'selftest') {
    const { backend, label } = reviewBackend();
    console.log('Autotest: ' + label);
    return selfTest(backend, (line) => console.log(line));
  }
  const { backend } = reviewBackend();
  const agent = () => agentSchema.parse(option(args, '--agent') ?? process.env.REVIEW_AGENT);
  const print = (value: unknown) => console.log(JSON.stringify(value, null, 2));
  if (command === 'add') {
    if (!args[0]) throw new ReviewError('Podaj ID oferty albo plik pakietu JSON');
    const input = args[0].endsWith('.json')
      ? JSON.parse(await readFile(args[0], 'utf8'))
      : packageFromArgs(args, process.env.REVIEW_AGENT);
    const item = await addPackage(backend, input);
    return print({ ok: true, offerId: item.offerId, version: latest(item)!.version });
  }
  if (command === 'pending') return print(await pendingDecisions(backend, agent()));
  if (command === 'wait') {
    // Default fits agent tools that stop commands after ~2 minutes; loop for longer waits.
    const minutes = Number(option(args, '--timeout') ?? 1.5);
    return print(
      await waitForDecisions(backend, agent(), {
        timeoutMs: minutes * 60000,
        offerId: option(args, '--offer'),
      }),
    );
  }
  if (command === 'ack') {
    if (!args[0]) throw new ReviewError('Podaj ID oferty');
    const item = await acknowledge(backend, args[0], args[1] ? Number(args[1]) : undefined);
    return print({ ok: true, offerId: item.offerId });
  }
  if (['reserve', 'start', 'sent', 'unclear', 'release'].includes(command)) {
    if (!args[0] || args[0].startsWith('--')) throw new ReviewError('Podaj ID oferty');
    const result = await reservation(backend, args[0], agent(), command as ReservationAction);
    print(result);
    if (!result.ok) process.exitCode = 2;
    return;
  }
  console.log(usage);
  process.exitCode = 1;
}

main().catch((e) => {
  console.error(
    e instanceof ZodError
      ? e.issues.map((i) => (i.path.join('.') || 'agent') + ': ' + i.message).join('\n')
      : e instanceof Error
        ? e.message
        : e,
  );
  process.exitCode = 1;
});
