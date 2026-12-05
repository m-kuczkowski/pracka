import http from 'node:http';
import { spawn } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { z, ZodError } from 'zod';
import { ReviewError, cvFile, latest, reviewItems, type ReviewBackend } from './store';
import {
  candidateQuestions,
  decideAndLearn,
  deleteAnswer,
  listAnswers,
  setAnswer,
} from './knowledge';

const answerSchema = z
  .object({ question: z.string().min(1).max(500), answer: z.string().min(1).max(4000) })
  .strict();
import { reviewPage } from './page';

const MAX_BODY = 16 * 1024;
const APP = 'jobpilot-review';

function send(
  res: http.ServerResponse,
  status: number,
  body: string | object,
  headers: Record<string, string> = {},
) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': typeof body === 'string' ? 'text/plain; charset=utf-8' : 'application/json',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Frame-Options': 'DENY',
    ...headers,
  });
  res.end(text);
}
async function readJson(req: http.IncomingMessage): Promise<unknown> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY) throw new ReviewError('Za duże żądanie');
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
const sameToken = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Local-only review server; callers must listen on 127.0.0.1. */
export function createReviewServer(
  backend: ReviewBackend,
  token = randomBytes(24).toString('hex'),
) {
  const server = http.createServer(async (req, res) => {
    try {
      const port = (server.address() as { port: number } | null)?.port;
      // Host check blocks DNS-rebinding pages from reading private CVs.
      if (![`127.0.0.1:${port}`, `localhost:${port}`].includes(req.headers.host ?? ''))
        return send(res, 403, 'Niedozwolony host');
      const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
      if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { app: APP });
      if (req.method === 'GET' && url.pathname === '/') {
        const nonce = randomBytes(16).toString('base64');
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'no-referrer',
          'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; frame-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
        });
        return res.end(reviewPage(nonce, token));
      }
      if (req.method === 'GET' && url.pathname === '/api/items') {
        const [items, questions, answers] = await Promise.all([
          reviewItems(backend),
          candidateQuestions(backend),
          listAnswers(backend),
        ]);
        return send(res, 200, {
          items,
          questions,
          answers: answers
            .filter((a) => a.answer)
            .sort((a, b) => a.question.localeCompare(b.question, 'pl')),
        });
      }
      const cv = /^\/cv\/([^/]+)\/(\d+)$/.exec(url.pathname);
      if (req.method === 'GET' && cv) {
        let id = '';
        try {
          id = decodeURIComponent(cv[1]);
        } catch {
          return send(res, 404, 'Brak pliku');
        }
        const file = await cvFile(backend, id, Number(cv[2]));
        if (!file) return send(res, 404, 'Brak pliku');
        res.writeHead(200, {
          'Content-Type': file.pdf
            ? 'application/pdf'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'Content-Disposition': file.pdf
            ? 'inline'
            : `attachment; filename="${id}-v${cv[2]}.docx"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "frame-ancestors 'self'",
        });
        return res.end(file.bytes);
      }
      if (req.method === 'POST' && url.pathname.startsWith('/api/')) {
        if (!sameToken(String(req.headers['x-review-token'] ?? ''), token))
          return send(res, 403, { error: 'Nieprawidłowy token sesji — odśwież stronę' });
        if (!req.headers['content-type']?.startsWith('application/json'))
          return send(res, 415, { error: 'Wymagany JSON' });
        const body = await readJson(req);
        if (url.pathname === '/api/decide')
          return send(res, 200, { item: await decideAndLearn(backend, body) });
        if (url.pathname === '/api/answer') {
          const a = answerSchema.parse(body);
          return send(res, 200, {
            answer: await setAnswer(backend, a.question, a.answer, 'candidate'),
          });
        }
        if (url.pathname === '/api/answer-delete') {
          await deleteAnswer(backend, answerSchema.pick({ question: true }).parse(body).question);
          return send(res, 200, { ok: true });
        }
      }
      return send(res, 404, 'Nie znaleziono');
    } catch (e) {
      const message =
        e instanceof ZodError
          ? e.issues[0]?.message
          : e instanceof ReviewError || e instanceof SyntaxError
            ? e.message
            : null;
      if (!res.headersSent)
        send(res, message ? 400 : 500, { error: message ?? 'Błąd serwera przeglądu' });
    }
  });
  return { server, token };
}
export async function isReviewServer(port: number) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(1000) });
    return ((await r.json()) as { app?: string }).app === APP;
  } catch {
    return false;
  }
}

/**
 * Calls `notify` for CV versions that appear after the first check, so a restart does not
 * repeat old notifications. Returns a stop function.
 */
export function watchNewCVs(
  backend: ReviewBackend,
  notify: (text: string) => void,
  intervalMs = 30000,
) {
  let seen: Set<string> | null = null;
  const check = async () => {
    try {
      const pending = (await reviewItems(backend)).filter((i) => !latest(i)?.decision);
      const keys = new Map(pending.map((i) => [i.offerId + '#' + latest(i)!.version, i]));
      if (seen)
        for (const [key, item] of keys)
          if (!seen.has(key)) notify(`${item.company} · ${item.title}`);
      seen = new Set(keys.keys());
    } catch {
      /* Temporary network errors are retried on the next tick. */
    }
  };
  const ready = check();
  const timer = setInterval(() => void ready.then(check), intervalMs);
  return { stop: () => clearInterval(timer), check, ready };
}
export function macNotification(text: string) {
  if (process.platform !== 'darwin') return;
  spawn(
    'osascript',
    [
      '-e',
      'on run argv',
      '-e',
      'display notification (item 1 of argv) with title "Nowe CV do przejrzenia" sound name "Glass"',
      '-e',
      'end run',
      text,
    ],
    { stdio: 'ignore' },
  ).on('error', () => {});
}
