import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  acknowledge,
  addPackage,
  cvFile,
  decide,
  pendingDecisions,
  reservation,
  type ReviewBackend,
} from './store';

const PDF = '%PDF-1.4\n% JobPilot self-test (fictional)\n%%EOF\n';

/** End-to-end check against the configured backend; removes its own test record. */
export async function selfTest(backend: ReviewBackend, log: (line: string) => void = () => {}) {
  const offerId = 'SELFTEST-' + randomUUID().slice(0, 8);
  const dir = await mkdtemp(path.join(tmpdir(), 'review-selftest-'));
  const step = (ok: boolean, text: string) => {
    log((ok ? 'OK   ' : 'BŁĄD ') + text);
    if (!ok) throw new Error(text);
  };
  try {
    const race = await Promise.all([
      reservation(backend, offerId, 'codex', 'reserve'),
      reservation(backend, offerId, 'claude', 'reserve'),
    ]);
    step(
      race.filter((r) => r.ok).length === 1,
      'równoczesna rezerwacja: wygrywa dokładnie jeden agent',
    );
    const agent = race[0].ok ? 'codex' : 'claude';
    const cv = path.join(dir, 'cv.pdf');
    await writeFile(cv, PDF);
    await addPackage(backend, {
      offerId,
      agent,
      company: 'Test',
      title: 'Autotest przeglądu',
      cv,
    });
    const stored = await cvFile(backend, offerId, 1);
    step(stored?.bytes.toString() === PDF, 'zapis i odczyt CV w prywatnym magazynie');
    await decide(backend, { offerId, version: 1, type: 'accept' });
    const pending = (await pendingDecisions(backend, agent)).find((d) => d.offerId === offerId);
    step(pending?.sheetStatus === 'Zatwierdzona', 'decyzja widoczna dla agenta');
    await acknowledge(backend, offerId);
    const start = await reservation(backend, offerId, agent, 'start');
    step(start.ok && start.state === 'sending', 'zgoda na wysyłkę po akceptacji');
    const sent = await reservation(backend, offerId, agent, 'sent');
    step(sent.ok && sent.state === 'sent', 'zapis wysyłki');
    log('Wszystko działa.');
  } finally {
    await backend.remove(offerId).catch(() => log('Uwaga: nie usunięto rekordu ' + offerId));
    await rm(dir, { recursive: true, force: true });
  }
}
