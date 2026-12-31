import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { FileBackend, addPackage, reservation, reviewItems } from '../src/lib/review/store';
import {
  addPortalNote,
  agentStatus,
  askQuestion,
  candidateQuestions,
  decideAndLearn,
  findAnswers,
  portalNotes,
  setAnswer,
  similarity,
  waitForUpdates,
} from '../src/lib/review/knowledge';
import { createReviewServer } from '../src/lib/review/server';

let dir: string, backend: FileBackend, pdf: string;
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'knowledge-'));
  backend = new FileBackend(path.join(dir, 'store'));
  pdf = path.join(dir, 'cv.pdf');
  await writeFile(pdf, '%PDF-1.4 fictional');
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe('answer bank', () => {
  it('matches differently worded form questions', () => {
    expect(
      similarity(
        'Jakie są Twoje oczekiwania finansowe?',
        'Oczekiwania finansowe (brutto miesięcznie)',
      ),
    ).toBeGreaterThan(0.34);
    expect(similarity('Numer telefonu', 'Twój numer telefonu')).toBeGreaterThan(0.6);
    expect(similarity('Numer telefonu', 'Okres wypowiedzenia')).toBe(0);
  });
  it('asks once, delivers the answer once and reuses it afterwards', async () => {
    expect(
      await askQuestion(backend, 'Czy masz uprawnienia na wózek widłowy?', 'codex', {
        offerId: 'PL-1',
      }),
    ).toEqual({
      answered: false,
      question: 'Czy masz uprawnienia na wózek widłowy?',
    });
    const open = await candidateQuestions(backend);
    expect(open[0]).toMatchObject({ askedBy: 'codex', offerId: 'PL-1' });
    expect(open.some((q) => q.question === 'Numer telefonu')).toBe(true);
    expect(
      (await waitForUpdates(backend, 'codex', { timeoutMs: 30, intervalMs: 10 })).answers,
    ).toEqual([]);
    await setAnswer(backend, 'Czy masz uprawnienia na wózek widłowy?', 'Nie', 'candidate');
    expect((await waitForUpdates(backend, 'codex', { timeoutMs: 30 })).answers).toEqual([
      { question: 'Czy masz uprawnienia na wózek widłowy?', answer: 'Nie', offerId: 'PL-1' },
    ]);
    expect(
      (await waitForUpdates(backend, 'codex', { timeoutMs: 30, intervalMs: 10 })).answers,
    ).toEqual([]);
    expect(await askQuestion(backend, 'czy masz uprawnienia na wozek widlowy', 'claude')).toEqual({
      answered: true,
      answer: 'Nie',
    });
    expect((await findAnswers(backend, 'Uprawnienia na wózek widłowy'))[0].answer).toBe('Nie');
  });
  it('learns form answers approved together with the CV', async () => {
    await reservation(backend, 'PL-2', 'claude', 'reserve');
    await addPackage(backend, {
      offerId: 'PL-2',
      agent: 'claude',
      company: 'Firma',
      title: 'Analityczka',
      cv: pdf,
      answers: [{ question: 'Od kiedy możesz rozpocząć pracę?', answer: 'Od 1 lutego' }],
      coverLetter: 'Szanowni Państwo…',
    });
    expect(
      (await reviewItems(backend)).find((i) => i.offerId === 'PL-2')!.versions[0].coverLetter,
    ).toBe('Szanowni Państwo…');
    await decideAndLearn(backend, { offerId: 'PL-2', version: 1, type: 'accept' });
    expect((await findAnswers(backend, 'Od kiedy możesz zacząć pracę?'))[0]).toMatchObject({
      answer: 'Od 1 lutego',
    });
    expect(
      (await candidateQuestions(backend)).some(
        (q) => q.question === 'Od kiedy możesz rozpocząć pracę?',
      ),
    ).toBe(false);
  });
  it('keeps knowledge records out of the CV queue and reserved IDs away from offers', async () => {
    expect((await reviewItems(backend)).every((i) => !i.offerId.startsWith('kv.'))).toBe(true);
    await expect(reservation(backend, 'kv.answer.x', 'codex', 'reserve')).rejects.toThrow(
      'zarezerwowany',
    );
  });
});

describe('portal notes and status', () => {
  it('shares navigation tips by domain', async () => {
    await addPortalNote(
      backend,
      'https://www.pracuj.pl/praca/oferta,123',
      'Aplikuj: przycisk na dole, logowanie Google',
      'codex',
    );
    await addPortalNote(
      backend,
      'pracuj.pl',
      'Aplikuj: przycisk na dole, logowanie Google',
      'claude',
    );
    const notes = await portalNotes(backend, 'https://pracuj.pl/x');
    expect(notes.portal).toBe('pracuj.pl');
    expect(notes.notes.map((n) => n.agent)).toEqual(['claude']);
  });
  it('adds the general notes of a portal to its company subdomains', async () => {
    await addPortalNote(backend, 'traffit.com', 'Listy klikaj', 'claude');
    await addPortalNote(backend, 'firma.traffit.com', 'Telefon z +48', 'claude');
    const notes = async (url: string) => (await portalNotes(backend, url)).notes.map((n) => n.note);
    expect(await notes('https://firma.traffit.com/x')).toEqual(['Telefon z +48', 'Listy klikaj']);
    expect(await notes('inna.traffit.com')).toEqual(['Listy klikaj']);
    expect(await notes('traffit.com')).toEqual(['Listy klikaj']);
    expect(await notes('example.com')).toEqual([]);
  });
  it('reports the stage of each offer', async () => {
    await reservation(backend, 'PL-3', 'codex', 'reserve');
    const status = await agentStatus(backend, 'codex');
    expect(status.offers.find((o) => o.offerId === 'PL-3')?.stage).toBe(
      'zarezerwowana — przygotuj CV',
    );
    const claude = await agentStatus(backend, 'claude');
    expect(claude.offers.find((o) => o.offerId === 'PL-2')?.stage).toBe('decyzja do arkusza (ack)');
  });
});

describe('review page answers', () => {
  it('lists open questions and saves candidate answers with the session token', async () => {
    const { server, token } = createReviewServer(backend);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const data = await (await fetch(base + '/api/items')).json();
      expect(
        data.questions.some((q: { question: string }) => q.question === 'Numer telefonu'),
      ).toBe(true);
      const body = JSON.stringify({ question: 'Numer telefonu', answer: '+48 600 000 000' });
      const headers = { 'Content-Type': 'application/json' };
      expect((await fetch(base + '/api/answer', { method: 'POST', headers, body })).status).toBe(
        403,
      );
      const ok = await fetch(base + '/api/answer', {
        method: 'POST',
        headers: { ...headers, 'X-Review-Token': token },
        body,
      });
      expect(ok.status).toBe(200);
      expect((await findAnswers(backend, 'Twój numer telefonu'))[0].answer).toBe('+48 600 000 000');
      const del = await fetch(base + '/api/answer-delete', {
        method: 'POST',
        headers: { ...headers, 'X-Review-Token': token },
        body: JSON.stringify({ question: 'Numer telefonu' }),
      });
      expect(del.status).toBe(200);
      expect(await findAnswers(backend, 'Numer telefonu')).toEqual([]);
    } finally {
      server.close();
    }
  });
});
