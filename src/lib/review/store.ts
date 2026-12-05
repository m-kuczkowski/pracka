import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

export const sheetStatus = {
  accept: 'Zatwierdzona',
  fix: 'Do poprawy',
  reject: 'Oferta odrzucona',
} as const;
export type DecisionType = keyof typeof sheetStatus;
export type Agent = 'codex' | 'claude';
export type Decision = {
  type: DecisionType;
  comment: string;
  decidedAt: string;
  ackedAt: string | null;
};
export type Version = {
  version: number;
  file: string;
  createdAt: string;
  /** What the agent changed compared with the original CV, shown to the candidate. */
  changes?: string[];
  /** Planned form answers and cover letter, approved together with the CV. */
  formAnswers?: FormAnswer[];
  coverLetter?: string | null;
  decision: Decision | null;
};
export type FormAnswer = { question: string; answer: string };
export type ReservationState = 'reserved' | 'prepared' | 'sending' | 'unclear' | 'sent';
export type Reservation = {
  agent: Agent;
  state: ReservationState;
  updatedAt: string;
  expiresAt: string | null;
};
export type ReviewItem = {
  offerId: string;
  agent: Agent | null;
  company: string;
  title: string;
  location: string;
  url: string | null;
  summary: string;
  risks: string[];
  versions: Version[];
  reservation: Reservation | null;
  rev: number;
  /** Knowledge records (answer bank, portal notes) share the store under `kv.*` IDs. */
  kv?: { kind: string; key: string; value: unknown };
};
export class ReviewError extends Error {}

/** Storage for offer records; `put` must fail (return false) when `expectedRev` is stale. */
export interface ReviewBackend {
  list(): Promise<ReviewItem[]>;
  get(offerId: string): Promise<ReviewItem | null>;
  put(item: ReviewItem, expectedRev: number | null): Promise<boolean>;
  putFile(offerId: string, file: string, bytes: Buffer): Promise<void>;
  getFile(offerId: string, file: string): Promise<Buffer | null>;
  /** Deletes an offer and its files (self-test cleanup only). */
  remove(offerId: string): Promise<void>;
}

export const RESERVATION_MINUTES = 15;
export const MAX_CV_BYTES = 3 * 1024 * 1024;
export const offerIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/, 'ID oferty: litery, cyfry, . _ -');
export const agentSchema = z.enum(['codex', 'claude']);
export const packageSchema = z
  .object({
    offerId: offerIdSchema,
    agent: agentSchema,
    company: z.string().min(1).max(200),
    title: z.string().min(1).max(300),
    location: z.string().max(200).default(''),
    url: z
      .url({ protocol: /^https$/ })
      .nullable()
      .default(null),
    summary: z.string().max(4000).default(''),
    risks: z.array(z.string().max(500)).max(30).default([]),
    changes: z.array(z.string().min(1).max(300)).max(10).default([]),
    answers: z
      .array(
        z
          .object({ question: z.string().min(1).max(500), answer: z.string().min(1).max(4000) })
          .strict(),
      )
      .max(40)
      .default([]),
    coverLetter: z.string().max(8000).nullable().default(null),
    cv: z.string().min(1),
  })
  .strict();
export const decisionSchema = z
  .object({
    offerId: offerIdSchema,
    version: z.number().int().positive(),
    type: z.enum(['accept', 'fix', 'reject']),
    comment: z.string().trim().max(4000).default(''),
  })
  .strict()
  .refine((d) => d.type !== 'fix' || d.comment.length > 0, {
    message: 'Opisz, co poprawić',
    path: ['comment'],
  });

export const latest = (item: ReviewItem): Version | undefined =>
  item.versions[item.versions.length - 1];
const now = () => new Date().toISOString();
const blank = (offerId: string): ReviewItem => ({
  offerId,
  agent: null,
  company: '',
  title: '',
  location: '',
  url: null,
  summary: '',
  risks: [],
  versions: [],
  reservation: null,
  rev: 0,
});
export function activeReservation(r: Reservation | null, at = Date.now()) {
  return !!r && (r.state !== 'reserved' || (!!r.expiresAt && Date.parse(r.expiresAt) > at));
}

/** Read-modify-write with optimistic concurrency; concurrent writers retry on a fresh copy. */
async function mutate<T>(
  backend: ReviewBackend,
  offerId: string,
  change: (item: ReviewItem, exists: boolean) => T,
): Promise<{ item: ReviewItem; result: T }> {
  offerIdSchema.parse(offerId);
  if (offerId.startsWith('kv.')) throw new ReviewError('Identyfikator kv.* jest zarezerwowany');
  for (let attempt = 0; attempt < 8; attempt++) {
    const current = await backend.get(offerId);
    const item = structuredClone(current ?? blank(offerId));
    const result = change(item, !!current);
    item.rev = (current?.rev ?? 0) + 1;
    if (await backend.put(item, current ? current.rev : null)) return { item, result };
    await new Promise((r) => setTimeout(r, 20 + Math.random() * 80));
  }
  throw new ReviewError('Rekord oferty jest równocześnie zmieniany; ponów za chwilę');
}

export type ReservationAction = 'reserve' | 'start' | 'sent' | 'unclear' | 'release';
export type ReservationResult =
  { ok: true; state: ReservationState | 'released' } | { ok: false; reason: string };
/** Shared reservation state machine; replaces the former Apps Script lock. */
export async function reservation(
  backend: ReviewBackend,
  offerId: string,
  agent: Agent,
  action: ReservationAction,
): Promise<ReservationResult> {
  agentSchema.parse(agent);
  const { result } = await mutate<ReservationResult>(backend, offerId, (item) => {
    const r = item.reservation,
      mine = r?.agent === agent,
      at = Date.now(),
      v = latest(item);
    if (action === 'reserve') {
      if (v?.decision?.type === 'reject') return { ok: false, reason: 'rejected' };
      if (r && !mine && activeReservation(r, at)) return { ok: false, reason: 'taken:' + r.agent };
      if (mine && r!.state !== 'reserved') return { ok: true, state: r!.state };
      item.reservation = {
        agent,
        state: 'reserved',
        updatedAt: now(),
        expiresAt: new Date(at + RESERVATION_MINUTES * 60000).toISOString(),
      };
      return { ok: true, state: 'reserved' };
    }
    if (!r || !mine || !activeReservation(r, at)) return { ok: false, reason: 'not-owner' };
    let next: ReservationState | 'released' | null = null;
    if (action === 'start' && r.state === 'prepared') {
      if (v?.decision?.type !== 'accept') return { ok: false, reason: 'not-approved' };
      if (!v.decision.ackedAt) return { ok: false, reason: 'sheet-not-updated' };
      next = 'sending';
    }
    if (action === 'sent' && ['sending', 'unclear', 'sent'].includes(r.state)) next = 'sent';
    if (action === 'unclear' && ['sending', 'unclear'].includes(r.state)) next = 'unclear';
    if (action === 'release' && ['reserved', 'prepared'].includes(r.state)) next = 'released';
    if (!next) return { ok: false, reason: 'state:' + r.state };
    item.reservation =
      next === 'released' ? null : { agent, state: next, updatedAt: now(), expiresAt: null };
    return { ok: true, state: next };
  });
  return result;
}

/** Adds a CV version for review. Requires the agent's reservation; another version only after „Popraw”. */
export async function addPackage(backend: ReviewBackend, input: unknown): Promise<ReviewItem> {
  const pkg = packageSchema.parse(input);
  const ext = path.extname(pkg.cv).toLowerCase();
  if (!['.pdf', '.docx'].includes(ext)) throw new ReviewError('CV musi być plikiem PDF lub DOCX');
  const stat = await fs.stat(pkg.cv).catch(() => null);
  if (!stat?.isFile()) throw new ReviewError('Nie znaleziono pliku CV: ' + pkg.cv);
  if (stat.size > MAX_CV_BYTES) throw new ReviewError('Plik CV przekracza 3 MB');
  const bytes = await fs.readFile(pkg.cv);
  const check = (item: ReviewItem) => {
    const r = item.reservation;
    if (
      !r ||
      r.agent !== pkg.agent ||
      !activeReservation(r) ||
      !['reserved', 'prepared'].includes(r.state)
    )
      throw new ReviewError('Najpierw zarezerwuj ofertę: npm run review -- reserve ' + pkg.offerId);
    const decision = latest(item)?.decision;
    if (latest(item) && !decision) throw new ReviewError('Poprzednia wersja czeka na decyzję');
    if (decision && decision.type !== 'fix')
      throw new ReviewError(
        decision.type === 'accept' ? 'CV już zaakceptowane' : 'Oferta została odrzucona',
      );
    if (decision && !decision.ackedAt)
      throw new ReviewError('Najpierw potwierdź odbiór uwag: npm run review -- ack ' + pkg.offerId);
    return (latest(item)?.version ?? 0) + 1;
  };
  const before = await backend.get(pkg.offerId);
  const version = check(before ?? blank(pkg.offerId)),
    file = `v${version}${ext}`;
  // The file name is version-specific, so an upload never overwrites a reviewed CV.
  await backend.putFile(pkg.offerId, file, bytes);
  const { item } = await mutate(backend, pkg.offerId, (item) => {
    if (check(item) !== version) throw new ReviewError('Inna wersja została dodana równocześnie');
    const { cv: _cv, changes, answers, coverLetter, ...meta } = pkg;
    void _cv;
    Object.assign(item, meta);
    item.versions.push({
      version,
      file,
      createdAt: now(),
      changes,
      formAnswers: answers,
      coverLetter,
      decision: null,
    });
    item.reservation = { agent: pkg.agent, state: 'prepared', updatedAt: now(), expiresAt: null };
  });
  return item;
}

export async function decide(backend: ReviewBackend, input: unknown): Promise<ReviewItem> {
  const d = decisionSchema.parse(input);
  const { item } = await mutate(backend, d.offerId, (item, exists) => {
    const current = latest(item);
    if (!exists || !current) throw new ReviewError('Nie ma takiej oferty');
    if (current.version !== d.version) throw new ReviewError('Ta wersja CV jest nieaktualna');
    if (current.decision) throw new ReviewError('Decyzja została już zapisana');
    current.decision = { type: d.type, comment: d.comment, decidedAt: now(), ackedAt: null };
  });
  return item;
}

export type PendingDecision = {
  offerId: string;
  agent: Agent;
  version: number;
  decision: DecisionType;
  sheetStatus: (typeof sheetStatus)[DecisionType];
  comment: string;
  decidedAt: string;
  file: string;
};
/** Decisions the agent still has to apply to the sheet. */
export async function pendingDecisions(
  backend: ReviewBackend,
  agent?: string,
): Promise<PendingDecision[]> {
  return (await reviewItems(backend))
    .filter((i) => !agent || i.agent === agent)
    .flatMap((i) => {
      const v = latest(i)!;
      return v.decision && !v.decision.ackedAt
        ? [
            {
              offerId: i.offerId,
              agent: i.agent!,
              version: v.version,
              decision: v.decision.type,
              sheetStatus: sheetStatus[v.decision.type],
              comment: v.decision.comment,
              decidedAt: v.decision.decidedAt,
              file: v.file,
            },
          ]
        : [];
    });
}

/** Blocks until the agent has decisions to apply (or the timeout passes); saves polling turns. */
export async function waitForDecisions(
  backend: ReviewBackend,
  agent: string,
  options: { timeoutMs?: number; intervalMs?: number; offerId?: string } = {},
): Promise<PendingDecision[]> {
  const deadline = Date.now() + (options.timeoutMs ?? 30 * 60000);
  for (;;) {
    const found = (await pendingDecisions(backend, agent)).filter(
      (d) => !options.offerId || d.offerId === options.offerId,
    );
    if (found.length || Date.now() >= deadline) return found;
    await new Promise((r) =>
      setTimeout(r, Math.min(options.intervalMs ?? 10000, Math.max(0, deadline - Date.now()))),
    );
  }
}

export async function acknowledge(backend: ReviewBackend, offerId: string, version?: number) {
  const { item } = await mutate(backend, offerId, (item) => {
    const v = version ? item.versions.find((x) => x.version === version) : latest(item);
    if (!v?.decision) throw new ReviewError('Brak decyzji do potwierdzenia');
    v.decision.ackedAt ??= now();
  });
  return item;
}

/** Offers that have at least one CV, newest first. */
export async function reviewItems(backend: ReviewBackend) {
  return (await backend.list())
    .filter((i) => i.versions.length && i.agent)
    .sort((a, b) => latest(b)!.createdAt.localeCompare(latest(a)!.createdAt));
}

export async function cvFile(backend: ReviewBackend, offerId: string, version: number) {
  if (!offerIdSchema.safeParse(offerId).success) return null;
  const v = (await backend.get(offerId))?.versions.find((x) => x.version === version);
  if (!v || !/^v\d+\.(pdf|docx)$/.test(v.file)) return null;
  const bytes = await backend.getFile(offerId, v.file);
  return bytes && { bytes, pdf: v.file.endsWith('.pdf') };
}

/** Single-computer backend (tests and offline use); a directory lock serialises writes. */
export class FileBackend implements ReviewBackend {
  constructor(private root: string) {}
  private dir(id: string) {
    return path.join(this.root, offerIdSchema.parse(id));
  }
  async list() {
    const entries = await fs.readdir(this.root, { withFileTypes: true }).catch(() => []);
    const items = await Promise.all(
      entries
        .filter((e) => e.isDirectory() && offerIdSchema.safeParse(e.name).success)
        .map((e) => this.get(e.name)),
    );
    return items.filter((i): i is ReviewItem => !!i);
  }
  async get(id: string) {
    const text = await fs.readFile(path.join(this.dir(id), 'offer.json'), 'utf8').catch(() => null);
    return text ? (JSON.parse(text) as ReviewItem) : null;
  }
  async put(item: ReviewItem, expectedRev: number | null) {
    return this.locked(async () => {
      const current = await this.get(item.offerId);
      if ((current?.rev ?? null) !== expectedRev) return false;
      await fs.mkdir(this.dir(item.offerId), { recursive: true, mode: 0o700 });
      const target = path.join(this.dir(item.offerId), 'offer.json'),
        tmp = target + '.' + randomUUID();
      await fs.writeFile(tmp, JSON.stringify(item, null, 2), { mode: 0o600 });
      await fs.rename(tmp, target);
      return true;
    });
  }
  async putFile(id: string, file: string, bytes: Buffer) {
    await fs.mkdir(this.dir(id), { recursive: true, mode: 0o700 });
    await fs.writeFile(path.join(this.dir(id), file), bytes, { mode: 0o600 });
  }
  async getFile(id: string, file: string) {
    return fs.readFile(path.join(this.dir(id), path.basename(file))).catch(() => null);
  }
  async remove(id: string) {
    await fs.rm(this.dir(id), { recursive: true, force: true });
  }
  private async locked<T>(fn: () => Promise<T>): Promise<T> {
    await fs.mkdir(this.root, { recursive: true, mode: 0o700 });
    const lock = path.join(this.root, '.lock');
    for (let n = 0; ; n++) {
      try {
        await fs.mkdir(lock);
        break;
      } catch {
        const stat = await fs.stat(lock).catch(() => null);
        if (stat && Date.now() - stat.mtimeMs > 30000)
          await fs.rm(lock, { recursive: true, force: true });
        if (n > 400) throw new ReviewError('Magazyn przeglądu jest zajęty');
        await new Promise((r) => setTimeout(r, 10));
      }
    }
    try {
      return await fn();
    } finally {
      await fs.rm(lock, { recursive: true, force: true });
    }
  }
}
