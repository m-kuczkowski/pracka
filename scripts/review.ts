import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { ZodError } from 'zod';
import { createReviewServer, isReviewServer } from '../src/lib/review/server';
import { reviewBackend, setupSupabase } from '../src/lib/review/backend';
import { selfTest } from '../src/lib/review/selftest';
import {
  ReviewError,
  acknowledge,
  addPackage,
  agentSchema,
  latest,
  pendingDecisions,
  reservation,
  type ReservationAction,
} from '../src/lib/review/store';

const usage = `Użycie: npm run review -- <polecenie>
  setup                                  sprawdza konfigurację Supabase na tym komputerze
  selftest                               pełny test obiegu na Supabase (sprząta po sobie)
  serve [--port 4319] [--no-open]        strona przeglądu CV (domyślne), otwiera przeglądarkę
  reserve <offerId> --agent <id>         rezerwuje ofertę na 15 min (ponowienie odnawia)
  add <pakiet.json>                      dodaje CV do przeglądu (wymaga rezerwacji)
  pending --agent <id>                   decyzje kandydatki do przeniesienia do arkusza
  ack <offerId> [wersja]                 potwierdza, że arkusz został zaktualizowany
  start <offerId> --agent <id>           zgoda na wysyłkę (tylko zaakceptowane CV)
  sent | unclear <offerId> --agent <id>  wynik wysyłki: potwierdzona / niejasna
  release <offerId> --agent <id>         zwalnia rezerwację przed wysyłką
Identyfikator agenta: --agent codex|claude albo REVIEW_AGENT w .env.local.`;

function option(args: string[], name: string) {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}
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

async function serve(args: string[]) {
  const port = Number(option(args, '--port') ?? process.env.REVIEW_PORT ?? 4319);
  const url = `http://127.0.0.1:${port}/`;
  const open = !args.includes('--no-open');
  if (await isReviewServer(port)) {
    console.log('Strona przeglądu już działa: ' + url);
    if (open) openBrowser(url);
    return;
  }
  const { backend, label } = reviewBackend();
  const { server } = createReviewServer(backend);
  server.listen(port, '127.0.0.1', () => {
    console.log(`Przegląd CV: ${url}  [${label}]  (Ctrl+C kończy)`);
    if (open) openBrowser(url);
  });
}

async function main() {
  const [command = 'serve', ...args] = process.argv.slice(2);
  if (command === 'serve') return serve(args);
  if (['help', '--help', '-h'].includes(command)) return console.log(usage);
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
    if (!args[0]) throw new ReviewError('Podaj ścieżkę pakietu JSON');
    const item = await addPackage(backend, JSON.parse(await readFile(args[0], 'utf8')));
    return print({ ok: true, offerId: item.offerId, version: latest(item)!.version });
  }
  if (command === 'pending') return print(await pendingDecisions(backend, agent()));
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
