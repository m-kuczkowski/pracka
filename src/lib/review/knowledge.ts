import { createHash } from 'node:crypto';
import {
  ReviewError,
  agentSchema,
  decide,
  latest,
  pendingDecisions,
  type Agent,
  type PendingDecision,
  type ReviewBackend,
  type ReviewItem,
} from './store';

/** Knowledge shared by both agents, stored next to offers under reserved `kv.*` IDs. */
type Kind = 'answer' | 'portal';
const now = () => new Date().toISOString();
const kvId = (kind: Kind, key: string) =>
  `kv.${kind}.${createHash('sha256').update(key).digest('hex').slice(0, 32)}`;

async function kvMutate<T>(
  backend: ReviewBackend,
  kind: Kind,
  key: string,
  change: (current: T | null) => T,
): Promise<T> {
  const id = kvId(kind, key);
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await backend.get(id);
    const value = change((current?.kv?.value as T | undefined) ?? null);
    const item: ReviewItem = {
      offerId: id,
      agent: null,
      company: '',
      title: '',
      location: '',
      url: null,
      summary: '',
      risks: [],
      versions: [],
      reservation: null,
      rev: (current?.rev ?? 0) + 1,
      kv: { kind, key, value },
    };
    if (await backend.put(item, current ? current.rev : null)) return value;
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80));
  }
  throw new ReviewError('Wpis jest równocześnie zmieniany; ponów za chwilę');
}
async function kvList<T>(backend: ReviewBackend, kind: Kind) {
  return (await backend.list())
    .filter((i) => i.kv?.kind === kind)
    .map((i) => ({ key: i.kv!.key, value: i.kv!.value as T }));
}

// ---- Answer bank -------------------------------------------------------------------------

export type Answer = {
  question: string;
  answer: string | null;
  source: 'candidate' | 'packet' | Agent;
  askedBy: Agent | null;
  offerId: string | null;
  context: string;
  askedAt: string | null;
  answeredAt: string | null;
  deliveredAt: string | null;
  updatedAt: string;
};
/** Questions most application forms ask; shown to the candidate until answered. */
export const PROFILE_QUESTIONS = [
  'Imię i nazwisko',
  'Adres e-mail do aplikacji',
  'Numer telefonu',
  'Miasto zamieszkania',
  'Od kiedy możesz rozpocząć pracę?',
  'Okres wypowiedzenia',
  'Oczekiwania finansowe (brutto miesięcznie)',
  'Preferowana forma zatrudnienia',
  'Znajomość języków (poziom)',
  'Link do profilu LinkedIn',
  'Zgoda na udział w przyszłych rekrutacjach (tak/nie)',
  'Prawo jazdy (kategoria)',
];

export function normalizeQuestion(q: string) {
  return q
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ł/g, 'l')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 200);
}
const tokens = (q: string) =>
  new Set(
    normalizeQuestion(q)
      .split(' ')
      .filter((t) => t.length > 2),
  );
/** Similarity 0–1: exact key match, otherwise token overlap (containment and Jaccard). */
export function similarity(a: string, b: string) {
  if (normalizeQuestion(a) === normalizeQuestion(b)) return 1;
  const x = tokens(a),
    y = tokens(b);
  if (!x.size || !y.size) return 0;
  const common = [...x].filter((t) => y.has(t)).length;
  return (
    Math.round(
      (0.5 * (common / Math.min(x.size, y.size)) + 0.5 * (common / new Set([...x, ...y]).size)) *
        100,
    ) / 100
  );
}

export async function listAnswers(backend: ReviewBackend) {
  return (await kvList<Answer>(backend, 'answer')).map((a) => a.value);
}
export async function setAnswer(
  backend: ReviewBackend,
  question: string,
  answer: string,
  source: Answer['source'],
) {
  const q = question.trim(),
    a = answer.trim();
  if (!q || q.length > 500) throw new ReviewError('Pytanie: 1–500 znaków');
  if (!a || a.length > 4000) throw new ReviewError('Odpowiedź: 1–4000 znaków');
  return kvMutate<Answer>(backend, 'answer', normalizeQuestion(q), (cur) => ({
    question: cur?.question ?? q,
    answer: a,
    source,
    askedBy: cur?.askedBy ?? null,
    offerId: cur?.offerId ?? null,
    context: cur?.context ?? '',
    askedAt: cur?.askedAt ?? null,
    answeredAt: now(),
    deliveredAt: cur?.askedBy && !cur.answer ? null : (cur?.deliveredAt ?? null),
    updatedAt: now(),
  }));
}
export async function deleteAnswer(backend: ReviewBackend, question: string) {
  await backend.remove(kvId('answer', normalizeQuestion(question)));
}
/** Best matches from the bank for a form question; agents decide whether one fits. */
export async function findAnswers(backend: ReviewBackend, question: string, limit = 3) {
  return (await listAnswers(backend))
    .filter((a) => a.answer)
    .map((a) => ({
      question: a.question,
      answer: a.answer!,
      score: similarity(question, a.question),
    }))
    .filter((m) => m.score >= 0.34)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
/**
 * Asks the candidate via the review page. An exact answer already in the bank is returned at
 * once, so nobody is asked twice.
 */
export async function askQuestion(
  backend: ReviewBackend,
  question: string,
  agent: Agent,
  opts: { offerId?: string; context?: string } = {},
) {
  agentSchema.parse(agent);
  const q = question.trim();
  if (!q || q.length > 500) throw new ReviewError('Pytanie: 1–500 znaków');
  const value = await kvMutate<Answer>(backend, 'answer', normalizeQuestion(q), (cur) =>
    cur?.answer
      ? cur
      : {
          question: cur?.question ?? q,
          answer: null,
          source: agent,
          askedBy: agent,
          offerId: opts.offerId ?? cur?.offerId ?? null,
          context: (opts.context ?? cur?.context ?? '').slice(0, 1000),
          askedAt: cur?.askedAt ?? now(),
          answeredAt: null,
          deliveredAt: null,
          updatedAt: now(),
        },
  );
  return value.answer
    ? { answered: true as const, answer: value.answer }
    : { answered: false as const, question: value.question };
}
/** Open questions for the page: asked by agents first, then unanswered profile basics. */
export async function candidateQuestions(backend: ReviewBackend) {
  const all = await listAnswers(backend);
  const known = new Set(all.map((a) => normalizeQuestion(a.question)));
  return [
    ...all
      .filter((a) => !a.answer)
      .sort((a, b) => (a.askedAt ?? '').localeCompare(b.askedAt ?? '')),
    ...PROFILE_QUESTIONS.filter((q) => !known.has(normalizeQuestion(q))).map((question) => ({
      question,
      answer: null,
      askedBy: null,
      offerId: null,
      context: 'Dane do formularzy — wypełnij raz, agenci użyją ich wszędzie',
    })),
  ];
}
/** Answers to this agent's questions that it has not received yet (delivered once). */
export async function deliverAnswers(backend: ReviewBackend, agent: Agent) {
  const fresh = (await listAnswers(backend)).filter(
    (a) => a.askedBy === agent && a.answer && !a.deliveredAt,
  );
  for (const a of fresh)
    await kvMutate<Answer>(backend, 'answer', normalizeQuestion(a.question), (cur) => ({
      ...(cur ?? a),
      deliveredAt: now(),
    }));
  return fresh.map((a) => ({ question: a.question, answer: a.answer!, offerId: a.offerId }));
}

/** Decision from the page; on acceptance the approved form answers enter the bank. */
export async function decideAndLearn(backend: ReviewBackend, input: unknown) {
  const item = await decide(backend, input);
  const v = latest(item);
  if (v?.decision?.type === 'accept')
    for (const qa of v.formAnswers ?? [])
      if (qa.answer.trim()) await setAnswer(backend, qa.question, qa.answer, 'packet');
  return item;
}

export async function waitForUpdates(
  backend: ReviewBackend,
  agent: Agent,
  options: { timeoutMs?: number; intervalMs?: number; offerId?: string } = {},
): Promise<{ decisions: PendingDecision[]; answers: Awaited<ReturnType<typeof deliverAnswers>> }> {
  const deadline = Date.now() + (options.timeoutMs ?? 90000);
  for (;;) {
    const decisions = (await pendingDecisions(backend, agent)).filter(
      (d) => !options.offerId || d.offerId === options.offerId,
    );
    const answers = await deliverAnswers(backend, agent);
    if (decisions.length || answers.length || Date.now() >= deadline) return { decisions, answers };
    await new Promise((r) =>
      setTimeout(r, Math.min(options.intervalMs ?? 10000, Math.max(0, deadline - Date.now()))),
    );
  }
}

// ---- Portal notes ------------------------------------------------------------------------

export type PortalNote = { note: string; agent: Agent; at: string };
export function portalKey(urlOrDomain: string) {
  const raw = urlOrDomain.trim().toLowerCase();
  let host = raw;
  try {
    host = new URL(raw.includes('://') ? raw : 'https://' + raw).hostname;
  } catch {
    throw new ReviewError('Podaj domenę albo adres strony');
  }
  return host.replace(/^www\./, '');
}
export async function portalNotes(backend: ReviewBackend, urlOrDomain: string) {
  const key = portalKey(urlOrDomain);
  // firma.traffit.com also gets the general notes saved for traffit.com
  const parts = key.split('.');
  const keys = parts
    .slice(0, Math.max(1, parts.length - 1))
    .map((_, i) => parts.slice(i).join('.'));
  const items = await Promise.all(keys.map((k) => backend.get(kvId('portal', k))));
  return {
    portal: key,
    notes: items.flatMap((item) => (item?.kv?.value as PortalNote[] | undefined) ?? []),
  };
}
/** Adds a navigation tip for a portal; keeps the 30 newest distinct notes. */
export async function addPortalNote(
  backend: ReviewBackend,
  urlOrDomain: string,
  note: string,
  agent: Agent,
) {
  agentSchema.parse(agent);
  const text = note.trim();
  if (!text || text.length > 1000) throw new ReviewError('Notatka: 1–1000 znaków');
  const key = portalKey(urlOrDomain);
  const notes = await kvMutate<PortalNote[]>(backend, 'portal', key, (cur) =>
    [...(cur ?? []).filter((n) => n.note !== text), { note: text, agent, at: now() }].slice(-30),
  );
  return { portal: key, notes };
}

// ---- Queue overview ----------------------------------------------------------------------

/** Where each of the agent's offers stands, for batch work. */
export async function agentStatus(backend: ReviewBackend, agent: Agent) {
  const offers = (await backend.list())
    .filter((i) => !i.kv && (i.agent === agent || i.reservation?.agent === agent))
    .map((i) => {
      const v = latest(i),
        d = v?.decision,
        r = i.reservation;
      const stage =
        r?.state === 'sent'
          ? 'wysłano'
          : r?.state === 'sending' || r?.state === 'unclear'
            ? 'wysyłka do weryfikacji'
            : d?.type === 'reject'
              ? d.ackedAt
                ? 'odrzucona'
                : 'odrzucona — zaktualizuj arkusz (ack) i release'
              : d && !d.ackedAt
                ? 'decyzja do arkusza (ack)'
                : d?.type === 'accept'
                  ? 'zaakceptowana — do wysłania (start)'
                  : d?.type === 'fix'
                    ? 'do poprawy — dodaj nową wersję (add)'
                    : v
                      ? 'czeka na kandydatkę'
                      : r
                        ? 'zarezerwowana — przygotuj CV'
                        : 'zwolniona';
      return {
        offerId: i.offerId,
        company: i.company || null,
        title: i.title || null,
        version: v?.version ?? null,
        stage,
        expiresAt: r?.state === 'reserved' ? r.expiresAt : null,
      };
    })
    .filter((o) => o.stage !== 'zwolniona' && o.stage !== 'odrzucona' && o.stage !== 'wysłano');
  const questions = (await listAnswers(backend))
    .filter((a) => a.askedBy === agent && !a.answer)
    .map((a) => ({ question: a.question, offerId: a.offerId }));
  return { offers, openQuestions: questions };
}
