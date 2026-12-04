import { createHash, randomUUID } from 'node:crypto';
import { decode } from 'he';
import type { Category, Job, Settings } from '../domain';
export const hash = (text: string) => createHash('sha256').update(text).digest('hex');
export function cleanText(s: string) {
  return decode(decode(s))
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export function canonicalUrl(raw: string) {
  const u = new URL(raw);
  if (u.protocol !== 'https:' || u.username || u.password) throw new Error('Niedozwolony URL');
  u.hash = '';
  for (const k of [...u.searchParams.keys()])
    if (/^(utm_|ref$|source$|tracking)/i.test(k)) u.searchParams.delete(k);
  u.searchParams.sort();
  return u.toString().replace(/\/$/, '');
}
export function dateOrNull(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  const n = Date.parse(value);
  return Number.isFinite(n) && n <= Date.now() + 86400000 ? new Date(n).toISOString() : null;
}
export function category(text: string): Category {
  if (/graphic|grafik|prepress|dtp|layout|artwork|photo|design|druckvorstufe/i.test(text))
    return 'DESIGN';
  if (/marketing|content|produktdaten|e-commerce|catalogue/i.test(text)) return 'MARKETING';
  if (
    /office|administrat|back.?office|büro|sachbearbeit|data entry|datenerfassung|document|auftragsbearbeit/i.test(
      text,
    )
  )
    return 'OFFICE';
  if (/verkauf|retail|store|regal|filial|warenverräum/i.test(text)) return 'RETAIL';
  if (/lager|warehouse|logisti|pick|kommission|fulfillment|stockroom/i.test(text))
    return 'LOGISTICS';
  return 'PRODUCTION';
}
export function workload(text: string) {
  const range = text.match(/(\d{2,3})\s*[-–]\s*(\d{2,3})\s*%/);
  const one = text.match(/(?:^|\D)(\d{2,3})\s*%/);
  if (range) return { min: +range[1], max: +range[2] };
  if (one) return { min: +one[1], max: +one[1] };
  if (/full.?time|vollzeit/i.test(text)) return { min: 100, max: 100 };
  return { min: null, max: null };
}
export function language(text: string) {
  if (
    /(?:deutsch|german)[\s\S]{0,30}(?:C1|C2|B2)|(?:B2|C1|C2)[\s\S]{0,20}(?:deutsch|german)|fliessend.*deutsch|fließend.*deutsch|fluent german|deutsch.*muttersprache/i.test(
      text,
    )
  )
    return 'B2/C1';
  if (/(?:deutsch|german)[\s\S]{0,20}B1|B1.*deutsch/i.test(text)) return 'B1';
  if (
    /(?:deutsch|german)[\s\S]{0,20}A[12]|A[12].*deutsch|grundkenntnisse.*deutsch|basic german/i.test(
      text,
    )
  )
    return 'A1/A2';
  if (/gute deutschkenntnisse/i.test(text)) return 'GUTE_DEUTSCHKENNTNISSE';
  if (/english.*sufficient|english.only|englisch.*ausreichend/i.test(text))
    return 'ENGLISH_SUFFICIENT';
  return 'UNKNOWN';
}
export function permitRisk(text: string) {
  return /(?:existing|valid|gültig|vorhanden|bereits)[\s\S]{0,50}(?:permit|bewilligung)|(?:permit|bewilligung)[\s\S]{0,30}(?:required|erforderlich|voraussetzung)/i.test(
    text,
  );
}
export interface RawJob {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  url: string;
  applyUrl?: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
  country?: string | null;
}
export function normalize(
  raw: RawJob,
  workspace_id: string,
  source: string,
  now = new Date().toISOString(),
): Job {
  const description = cleanText(raw.description),
    t = raw.title + ' ' + description,
    w = workload(t);
  const country =
    raw.country ??
    (/schweiz|switzerland|zürich|zurich|thalwil|horgen|schlieren|dietikon|kloten|spreitenbach|adliswil|rümlang|kilchberg|rüschlikon|urdorf|langnau/i.test(
      raw.location,
    )
      ? 'CH'
      : null);
  const publishedAt = dateOrNull(raw.publishedAt);
  return {
    id: randomUUID(),
    workspace_id,
    created_at: now,
    updated_at: now,
    company: raw.company,
    title: raw.title,
    description,
    location: raw.location,
    country,
    category: category(raw.title + ' ' + description),
    workloadMin: w.min,
    workloadMax: w.max,
    contract: /unbefristet|permanent/i.test(t)
      ? 'PERMANENT'
      : /temporary|temporär|try.and.hire/i.test(t)
        ? 'TEMPORARY'
        : null,
    shifts: /12\s*[- ]?(?:hour|stunden)/i.test(t)
      ? '12h'
      : /schicht|shift/i.test(t)
        ? 'ROTATING'
        : null,
    german: language(t),
    english: /english|englisch/i.test(t) ? 'REQUIRED_UNSPECIFIED' : 'UNKNOWN',
    physical: /heavy|schwer|(?:1[5-9]|[2-9]\d)\s*kg/i.test(t)
      ? 'HEAVY'
      : /leicht|light|small.?item|kleinteil/i.test(t)
        ? 'LIGHT'
        : 'UNKNOWN',
    software: ['Photoshop', 'Illustrator', 'InDesign', 'Figma'].filter((x) =>
      t.toLowerCase().includes(x.toLowerCase()),
    ),
    permitRisk: permitRisk(t),
    residencyRisk: /residen[ct].*switzerland|wohnsitz.*schweiz/i.test(t),
    salary: null,
    source,
    sourceJobId: raw.id,
    canonicalUrl: canonicalUrl(raw.url),
    applicationUrl: canonicalUrl(raw.applyUrl ?? raw.url),
    publishedAt,
    sourceUpdatedAt: dateOrNull(raw.updatedAt),
    firstSeenAt: now,
    lastSeenAt: now,
    lastCheckedAt: null,
    freshness:
      publishedAt && Date.parse(now) - Date.parse(publishedAt) < 86400000
        ? 'NEWLY_PUBLISHED'
        : 'NEWLY_DISCOVERED',
    active: 'UNKNOWN',
    linkStatus: 'UNVERIFIED',
    contentHash: hash(JSON.stringify([raw.title, description, raw.location, w])),
    score: 0,
    confidence: 0,
    recommendation: 'BACKUP',
    strengths: [],
    risks: [],
    missing: [],
    components: {},
    commute: null,
    demo: false,
  };
}
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const sourceKey = (j: Job) => JSON.stringify([j.source, j.sourceJobId]);
const contentKey = (j: Job) =>
  JSON.stringify([norm(j.company), norm(j.title), norm(j.location), j.contentHash]);
/** Hash lookup equivalent to scanning with `duplicate()` and taking the first match. */
export class DuplicateIndex {
  private order = new Map<string, number>();
  private jobs: Job[] = [];
  private keys = [
    new Map<string, string[]>(),
    new Map<string, string[]>(),
    new Map<string, string[]>(),
  ];
  constructor(jobs: Job[] = []) {
    for (const j of jobs) this.add(j);
  }
  add(job: Job) {
    const known = this.order.get(job.id);
    if (known !== undefined) {
      this.jobs[known] = job;
    } else {
      this.order.set(job.id, this.jobs.length);
      this.jobs.push(job);
    }
    [sourceKey(job), job.canonicalUrl, contentKey(job)].forEach((k, i) => {
      const ids = this.keys[i].get(k);
      if (!ids) this.keys[i].set(k, [job.id]);
      else if (!ids.includes(job.id)) ids.push(job.id);
    });
  }
  find(job: Job): Job | undefined {
    const hits = [sourceKey(job), job.canonicalUrl, contentKey(job)]
      .flatMap((k, i) => this.keys[i].get(k) ?? [])
      .map((id) => this.order.get(id)!)
      .filter((i) => duplicate(this.jobs[i], job));
    return hits.length ? this.jobs[Math.min(...hits)] : undefined;
  }
}
export function duplicate(a: Job, b: Job) {
  if (
    (a.source === b.source && a.sourceJobId === b.sourceJobId) ||
    a.canonicalUrl === b.canonicalUrl
  )
    return true;
  return (
    norm(a.company) === norm(b.company) &&
    norm(a.title) === norm(b.title) &&
    norm(a.location) === norm(b.location) &&
    a.contentHash === b.contentHash
  );
}
export function feedbackRanking(job: Job, reason: string): Job {
  if (reason === 'GOOD_MATCH')
    return {
      ...job,
      strengths: [...new Set([...job.strengths, 'Dopasowanie potwierdzone przez użytkownika'])],
    };
  const labels: Record<string, string> = {
    NOT_RELEVANT: 'Nietrafiona oferta',
    GERMAN: 'Niemiecki za trudny',
    DISTANCE: 'Dojazd za daleki',
    PHYSICAL: 'Zbyt fizyczna',
    QUALIFICATIONS: 'Brak wymaganych kwalifikacji',
    DUPLICATE: 'Zgłoszony duplikat',
    EXPIRED: 'Wygaśnięcie zgłoszone przez użytkownika',
  };
  if (!labels[reason]) return job;
  return {
    ...job,
    score: Math.min(job.score, ['DUPLICATE', 'EXPIRED'].includes(reason) ? 2 : 6.9),
    recommendation: ['DUPLICATE', 'EXPIRED'].includes(reason) ? 'SKIP' : 'BACKUP',
    risks: [...new Set([...job.risks, 'Feedback: ' + labels[reason]])],
  };
}
export function evaluate(job: Job, settings: Settings, verifiedSkills: string[] = []): Job {
  const blocks: string[] = [],
    risks: string[] = [],
    missing: string[] = [];
  const t = job.title + ' ' + job.description;
  const missingSoftware = job.software.filter(
    (tool) => !verifiedSkills.some((f) => f.toLowerCase().includes(tool.toLowerCase())),
  );
  if (job.country !== 'CH') blocks.push('Lokalizacja w Szwajcarii niepotwierdzona');
  if (!settings.categories.includes(job.category)) blocks.push('Kategoria wyłączona');
  if (job.workloadMax !== null && job.workloadMax < settings.minWorkload)
    blocks.push('Brak możliwości zatrudnienia na wymagany etat');
  if (job.physical === 'HEAVY') blocks.push('Ciężka praca fizyczna');
  if (job.shifts === '12h') blocks.push('Zmiany 12-godzinne');
  if (
    /senior|manager|director|leiter|head of|pflege|nurs|housekeeping|zimmermädchen|construction|bauarbeiter|delivery driver|lieferfahrer|beverage|getränke|möbel|furniture|truck loading|telefon.*deutsch|EFZ.*(?:erforderlich|zwingend|voraussetzung)|(?:required|mandatory).*EFZ/i.test(
      t,
    )
  )
    blocks.push('Wymagania lub rodzaj pracy poza profilem');
  if (/(?:[5-9]|\d{2})\+?\s*(?:years|jahre)\s*(?:of)?\s*(?:experience|erfahrung)/i.test(t))
    blocks.push('Wymagane wieloletnie doświadczenie specjalistyczne');
  if (settings.exclusions.some((x) => t.toLowerCase().includes(x.toLowerCase())))
    blocks.push('Wykluczenie użytkownika');
  if (job.german === 'B2/C1') blocks.push('Wymagana biegła znajomość niemieckiego');
  if (job.german === 'B1' || job.german === 'GUTE_DEUTSCHKENNTNISSE')
    risks.push('Niemiecki powyżej A2 — wymaga oceny');
  if (job.permitRisk)
    risks.push('⚠️ PERMIT RISK — employer explicitly asks for an existing permit');
  if (job.residencyRisk && settings.residency !== 'CH')
    risks.push('Wymagany pobyt w Szwajcarii; status kandydata niepotwierdzony');
  if (missingSoftware.length)
    risks.push('Umiejętności narzędziowe wymagają potwierdzenia: ' + missingSoftware.join(', '));
  if (job.workloadMax === null) missing.push('Wymiar etatu');
  if (job.german === 'UNKNOWN') missing.push('Wymagania językowe');
  if (job.physical === 'UNKNOWN') missing.push('Obciążenie fizyczne');
  if (!job.shifts) missing.push('Warunki zmian');
  if (!job.commute?.minutes) missing.push('Dokładny dojazd i zgodność zmian');
  if (job.linkStatus !== 'VERIFIED') missing.push('Aktywność linku aplikacyjnego');
  const minutes = job.commute?.minutes;
  if (minutes && minutes > settings.commuteMax)
    risks.push('Dojazd powyżej preferowanego limitu użytkownika');
  if (minutes && minutes > 60) blocks.push('Dojazd powyżej 60 minut');
  const components = {
    language:
      job.german === 'ENGLISH_SUFFICIENT'
        ? 10
        : job.german === 'A1/A2'
          ? 9
          : job.german === 'B1'
            ? 5
            : job.german === 'B2/C1'
              ? 0
              : 3,
    experience: missingSoftware.length ? 4 : job.software.length ? 9 : 6,
    physical: job.physical === 'LIGHT' ? 10 : job.physical === 'HEAVY' ? 0 : 4,
    commute: minutes
      ? minutes <= Math.min(40, settings.commuteMax)
        ? 10
        : minutes <= settings.commuteMax
          ? 7
          : minutes <= 60
            ? 3
            : 0
      : 3,
    workload: job.workloadMax === 100 ? 10 : job.workloadMax === null ? 4 : 0,
  };
  const total = Object.values(settings.weights).reduce((a, b) => a + b, 0) || 100;
  let score =
    Math.round(
      Object.entries(components).reduce(
        (s, [k, v]) => s + (v * settings.weights[k as keyof typeof components]) / total,
        0,
      ) * 10,
    ) / 10;
  if (blocks.length) score = Math.min(score, 2);
  if (
    missingSoftware.length ||
    job.residencyRisk ||
    job.permitRisk ||
    job.linkStatus !== 'VERIFIED'
  )
    score = Math.min(score, 6.9);
  const confidence = Math.max(15, 95 - missing.length * 12);
  return {
    ...job,
    score,
    confidence,
    recommendation: blocks.length
      ? 'SKIP'
      : score >= 7
        ? job.german === 'B1'
          ? 'APPLY_DESPITE_LANGUAGE'
          : 'APPLY'
        : 'BACKUP',
    risks: [...new Set([...blocks, ...risks])],
    missing,
    components,
    strengths: [
      ...(job.workloadMax === 100 ? ['Możliwy pełny etat'] : []),
      ...(job.physical === 'LIGHT' ? ['Lekka praca fizyczna'] : []),
    ],
  };
}
