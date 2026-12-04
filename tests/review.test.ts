import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  FileBackend,
  acknowledge,
  addPackage,
  decide,
  pendingDecisions,
  reservation,
  reviewItems,
} from '../src/lib/review/store';
import { createReviewServer } from '../src/lib/review/server';
import { reviewBackend } from '../src/lib/review/backend';
import { selfTest } from '../src/lib/review/selftest';

let dir: string, backend: FileBackend, pdf: string;
const pkg = (extra: object = {}) => ({
  offerId: 'PL-001',
  agent: 'codex',
  company: 'Fikcyjna Sp. z o.o.',
  title: 'Specjalistka ds. operacji',
  url: 'https://example.invalid/oferta',
  cv: pdf,
  ...extra,
});
beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'review-'));
  backend = new FileBackend(path.join(dir, 'store'));
  pdf = path.join(dir, 'cv.pdf');
  await writeFile(pdf, '%PDF-1.4 fictional');
  await writeFile(path.join(dir, 'cv.txt'), 'text');
});
afterAll(() => rm(dir, { recursive: true, force: true }));

describe('shared reservations', () => {
  it('lets exactly one of two simultaneous agents reserve an offer', async () => {
    const results = await Promise.all([
      reservation(backend, 'RACE-1', 'codex', 'reserve'),
      reservation(backend, 'RACE-1', 'claude', 'reserve'),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const winner = results[0].ok ? 'codex' : 'claude';
    expect(await reservation(backend, 'RACE-1', winner, 'reserve')).toEqual({
      ok: true,
      state: 'reserved',
    });
    expect(await reservation(backend, 'RACE-1', winner, 'release')).toEqual({
      ok: true,
      state: 'released',
    });
    expect((await reservation(backend, 'RACE-1', 'codex', 'reserve')).ok).toBe(true);
  });
  it('takes over an expired reservation', async () => {
    await reservation(backend, 'OLD-1', 'claude', 'reserve');
    const item = (await backend.get('OLD-1'))!;
    item.reservation!.expiresAt = new Date(Date.now() - 1000).toISOString();
    await backend.put({ ...item, rev: item.rev + 1 }, item.rev);
    expect((await reservation(backend, 'OLD-1', 'codex', 'reserve')).ok).toBe(true);
  });
});

describe('review flow', () => {
  it('runs reserve → fix loop → accept → send and maps decisions to sheet statuses', async () => {
    await expect(addPackage(backend, pkg())).rejects.toThrow('zarezerwuj');
    await reservation(backend, 'PL-001', 'codex', 'reserve');
    expect(await reservation(backend, 'PL-001', 'claude', 'reserve')).toEqual({
      ok: false,
      reason: 'taken:codex',
    });
    await addPackage(backend, pkg());
    await expect(addPackage(backend, pkg())).rejects.toThrow('czeka na decyzję');
    await expect(decide(backend, { offerId: 'PL-001', version: 1, type: 'fix' })).rejects.toThrow(
      'Opisz',
    );
    await decide(backend, { offerId: 'PL-001', version: 1, type: 'fix', comment: 'Skróć opis' });
    expect(await pendingDecisions(backend, 'codex')).toMatchObject([
      { offerId: 'PL-001', sheetStatus: 'Do poprawy', comment: 'Skróć opis' },
    ]);
    expect(await pendingDecisions(backend, 'claude')).toEqual([]);
    await expect(addPackage(backend, pkg())).rejects.toThrow('potwierdź odbiór');
    await acknowledge(backend, 'PL-001');
    await addPackage(backend, pkg());
    expect(await reservation(backend, 'PL-001', 'codex', 'start')).toEqual({
      ok: false,
      reason: 'not-approved',
    });
    await decide(backend, { offerId: 'PL-001', version: 2, type: 'accept' });
    expect((await reservation(backend, 'PL-001', 'codex', 'start')).ok).toBe(false);
    await acknowledge(backend, 'PL-001');
    expect(await reservation(backend, 'PL-001', 'claude', 'start')).toMatchObject({ ok: false });
    expect(await reservation(backend, 'PL-001', 'codex', 'start')).toEqual({
      ok: true,
      state: 'sending',
    });
    expect((await reservation(backend, 'PL-001', 'codex', 'release')).ok).toBe(false);
    expect(await reservation(backend, 'PL-001', 'codex', 'sent')).toEqual({
      ok: true,
      state: 'sent',
    });
    expect((await reviewItems(backend))[0].versions).toHaveLength(2);
  });
  it('blocks a rejected offer from further work', async () => {
    await reservation(backend, 'PL-009', 'claude', 'reserve');
    await addPackage(backend, pkg({ offerId: 'PL-009', agent: 'claude' }));
    await decide(backend, { offerId: 'PL-009', version: 1, type: 'reject', comment: 'Za daleko' });
    expect((await pendingDecisions(backend, 'claude'))[0].sheetStatus).toBe('Oferta odrzucona');
    await reservation(backend, 'PL-009', 'claude', 'release');
    expect(await reservation(backend, 'PL-009', 'codex', 'reserve')).toEqual({
      ok: false,
      reason: 'rejected',
    });
  });
  it('rejects unsafe IDs, file types and non-https links', async () => {
    await expect(reservation(backend, '../x', 'codex', 'reserve')).rejects.toThrow();
    await reservation(backend, 'A', 'codex', 'reserve');
    await expect(
      addPackage(backend, pkg({ offerId: 'A', cv: path.join(dir, 'cv.txt') })),
    ).rejects.toThrow('PDF');
    await expect(
      addPackage(backend, pkg({ offerId: 'A', url: 'javascript:alert(1)' })),
    ).rejects.toThrow();
  });
  it('requires Supabase unless the single-computer mode is explicit', () => {
    expect(() => reviewBackend({})).toThrow('SUPABASE_SERVICE_ROLE_KEY');
    expect(reviewBackend({ REVIEW_BACKEND: 'file', REVIEW_DIR: dir }).backend).toBeInstanceOf(
      FileBackend,
    );
  });
});

describe('self-test', () => {
  it('passes end to end and removes its record', async () => {
    const fresh = new FileBackend(path.join(dir, 'selftest'));
    const lines: string[] = [];
    await selfTest(fresh, (l) => lines.push(l));
    expect(lines.at(-1)).toBe('Wszystko działa.');
    expect(await fresh.list()).toEqual([]);
  });
});

describe('review server', () => {
  it('serves only to localhost and requires the session token for decisions', async () => {
    await reservation(backend, 'PL-002', 'codex', 'reserve');
    await addPackage(backend, pkg({ offerId: 'PL-002' }));
    const { server, token } = createReviewServer(backend);
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    try {
      const page = await fetch(base + '/');
      expect(page.headers.get('content-security-policy')).toContain("script-src 'nonce-");
      expect(await page.text()).toContain(token);
      const items = await (await fetch(base + '/api/items')).json();
      expect(items.items.map((i: { offerId: string }) => i.offerId)).toContain('PL-002');
      const cv = await fetch(base + '/cv/PL-002/1');
      expect(cv.headers.get('content-type')).toBe('application/pdf');
      expect(await cv.text()).toBe('%PDF-1.4 fictional');
      expect((await fetch(base + '/cv/..%2Fstore/1')).status).toBe(404);
      const body = JSON.stringify({ offerId: 'PL-002', version: 1, type: 'accept' });
      const json = { 'Content-Type': 'application/json' };
      expect(
        (await fetch(base + '/api/decide', { method: 'POST', headers: json, body })).status,
      ).toBe(403);
      const ok = await fetch(base + '/api/decide', {
        method: 'POST',
        headers: { ...json, 'X-Review-Token': token },
        body,
      });
      expect(ok.status).toBe(200);
      expect(
        (await pendingDecisions(backend)).find((d) => d.offerId === 'PL-002')?.sheetStatus,
      ).toBe('Zatwierdzona');
      const rebinding = await new Promise<number>((resolve) => {
        http
          .get(base + '/api/items', { headers: { host: 'evil.example' } }, (res) => {
            res.resume();
            resolve(res.statusCode ?? 0);
          })
          .on('error', () => resolve(0));
      });
      expect(rebinding).toBe(403);
    } finally {
      server.close();
    }
  });
});
