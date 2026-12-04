import { z } from 'zod';
import type { Source } from '../domain';
import type { RawJob } from './normalize';
import { getJSON, type JSONTransport } from './http';
const boardSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const ghSchema = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      absolute_url: z.string(),
      content: z.string().optional(),
      location: z.object({ name: z.string() }),
      updated_at: z.string().optional(),
    }),
  ),
});
const leverSchema = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    hostedUrl: z.string(),
    applyUrl: z.string(),
    descriptionPlain: z.string().optional(),
    description: z.string().optional(),
    categories: z.object({ location: z.string().optional() }),
    lists: z.array(z.object({ text: z.string(), content: z.string() })).optional(),
    additionalPlain: z.string().optional(),
  }),
);
const ashbySchema = z.object({
  jobs: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      location: z.string(),
      descriptionPlain: z.string(),
      jobUrl: z.string(),
      applyUrl: z.string(),
      publishedAt: z.string().optional(),
      isListed: z.boolean().optional(),
      address: z
        .object({ postalAddress: z.object({ addressCountry: z.string().optional() }).optional() })
        .optional(),
    }),
  ),
});
const smartSchema = z.object({
  content: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      ref: z.string(),
      location: z.object({ city: z.string().optional(), country: z.string().optional() }),
      releasedDate: z.string().optional(),
    }),
  ),
  totalFound: z.number(),
  offset: z.number().optional(),
});
export async function listATS(
  source: Source,
  transport: JSONTransport = getJSON,
): Promise<RawJob[]> {
  const board = boardSchema.parse(source.board);
  if (!source.verified) throw new Error('Identyfikator tablicy niezweryfikowany');
  if (source.provider === 'greenhouse') {
    const data = ghSchema.parse(
      await transport(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`),
    );
    return data.jobs.map((j) => ({
      id: String(j.id),
      title: j.title,
      company: source.name,
      location: j.location.name,
      description: j.content ?? '',
      url: j.absolute_url,
      updatedAt: j.updated_at,
    }));
  }
  if (source.provider === 'lever') {
    const out: RawJob[] = [];
    for (let skip = 0; skip < 10000; skip += 100) {
      const data = leverSchema.parse(
        await transport(
          `https://api.lever.co/v0/postings/${board}?mode=json&skip=${skip}&limit=100`,
        ),
      );
      out.push(
        ...data.map((j) => ({
          id: j.id,
          title: j.text,
          company: source.name,
          location: j.categories.location ?? 'UNKNOWN',
          description: [
            j.descriptionPlain ?? j.description ?? '',
            ...(j.lists ?? []).map((l) => l.text + ' ' + l.content),
            j.additionalPlain ?? '',
          ].join('\n'),
          url: j.hostedUrl,
          applyUrl: j.applyUrl,
        })),
      );
      if (data.length < 100) return out;
    }
    throw new Error('Limit paginacji Lever; zawęź tablicę');
  }
  if (source.provider === 'ashby') {
    const data = ashbySchema.parse(
      await transport(
        `https://api.ashbyhq.com/posting-api/job-board/${board}?includeCompensation=true`,
      ),
    );
    return data.jobs
      .filter((j) => j.isListed !== false)
      .map((j) => ({
        id: j.id,
        title: j.title,
        company: source.name,
        location: j.location,
        description: j.descriptionPlain,
        url: j.jobUrl,
        applyUrl: j.applyUrl,
        publishedAt: j.publishedAt,
        country: j.address?.postalAddress?.addressCountry ?? null,
      }));
  }
  if (source.provider === 'smartrecruiters') {
    const out: RawJob[] = [];
    for (let offset = 0; offset < 10000; offset += 100) {
      const data = smartSchema.parse(
        await transport(
          `https://api.smartrecruiters.com/v1/companies/${board}/postings?limit=100&offset=${offset}`,
        ),
      );
      for (const j of data.content) {
        const detail = z
          .object({
            jobAd: z.object({
              sections: z.record(z.string(), z.object({ text: z.string().optional() })),
            }),
            applyUrl: z.string().optional(),
          })
          .parse(
            await transport(
              `https://api.smartrecruiters.com/v1/companies/${board}/postings/${encodeURIComponent(j.id)}`,
            ),
          );
        out.push({
          id: j.id,
          title: j.name,
          company: source.name,
          location: j.location.city ?? 'UNKNOWN',
          country: j.location.country?.toUpperCase(),
          description: Object.values(detail.jobAd.sections)
            .map((s) => s.text ?? '')
            .join('\n'),
          url: detail.applyUrl ?? `https://jobs.smartrecruiters.com/${board}/${j.id}`,
          publishedAt: j.releasedDate,
        });
      }
      if (offset + data.content.length >= data.totalFound || data.content.length === 0) return out;
    }
    throw new Error('Limit paginacji SmartRecruiters');
  }
  throw new Error('Brak dozwolonego adaptera');
}
const braveSchema = z.object({
  web: z
    .object({
      results: z.array(
        z.object({
          title: z.string(),
          url: z.string(),
          description: z.string(),
          extra_snippets: z.array(z.string()).optional(),
        }),
      ),
    })
    .optional(),
  query: z.object({ more_results_available: z.boolean().optional() }).optional(),
});
export async function searchBrave(
  query: string,
  days: number,
  key: string,
  transport: JSONTransport = getJSON,
  offset = 0,
) {
  const url = new URL('https://api.search.brave.com/res/v1/web/search');
  Object.entries({
    q: query,
    country: 'CH',
    search_lang: 'de',
    count: '20',
    freshness: days === 7 ? 'pw' : 'pd',
    extra_snippets: 'true',
    offset: String(offset),
  }).forEach(([k, v]) => url.searchParams.set(k, v));
  const data = braveSchema.parse(await transport(url.toString(), { 'X-Subscription-Token': key }));
  return { more: data.query?.more_results_available ?? false, results: data.web?.results ?? [] };
}
export const locations = [
  'Thalwil',
  'Horgen',
  'Kilchberg',
  'Rüschlikon',
  'Adliswil',
  'Langnau am Albis',
  'Zürich',
  'Zürich Enge',
  'Zürich Altstetten',
  'Schlieren',
  'Urdorf',
  'Dietikon',
  'Spreitenbach',
  'Rümlang',
  'Kloten',
  'Zürich Flughafen',
];
export const terms = [
  'Produktionsmitarbeiter Verpackung Reinraum',
  'Montage Qualitätskontrolle Wäscherei',
  'Kommissionierung Kleinteilelager Picking Packing',
  'Filialmitarbeiter Warenverräumung Verkauf',
  'Junior Grafikdesigner DTP Druckvorstufe',
  'Junior Graphic Designer Artwork Assistant',
  'E-Commerce Assistant Produktdatenpflege',
  'Marketing Content Assistant',
  'Office Assistant Back Office Datenerfassung',
  'Administrative Assistant Order Processing',
];
export function rotatedQueries(day: number, limit: number) {
  const all = terms.flatMap((t) => locations.map((l) => `${t} ${l} 100% Stelle job`));
  return Array.from(
    { length: Math.min(limit, all.length) },
    (_, i) => all[(day * 23 + i) % all.length],
  );
}
// The production worker reads one page per task; the full-board helper is for fixture/live probes.
export async function listATSPage(
  source: Source,
  cursor = 0,
  transport: JSONTransport = getJSON,
): Promise<{ jobs: RawJob[]; next: number | null }> {
  const board = boardSchema.parse(source.board);
  if (!source.verified) throw new Error('Tablica niezweryfikowana');
  if (source.provider === 'lever') {
    const data = leverSchema.parse(
      await transport(
        `https://api.lever.co/v0/postings/${board}?mode=json&skip=${cursor}&limit=100`,
      ),
    );
    return {
      jobs: data.map((j) => ({
        id: j.id,
        title: j.text,
        company: source.name,
        location: j.categories.location ?? 'UNKNOWN',
        description: [
          j.descriptionPlain ?? j.description ?? '',
          ...(j.lists ?? []).map((l) => l.text + ' ' + l.content),
          j.additionalPlain ?? '',
        ].join('\n'),
        url: j.hostedUrl,
        applyUrl: j.applyUrl,
      })),
      next: data.length === 100 ? cursor + 100 : null,
    };
  }
  if (source.provider === 'smartrecruiters') {
    const data = smartSchema.parse(
      await transport(
        `https://api.smartrecruiters.com/v1/companies/${board}/postings?limit=100&offset=${cursor}`,
      ),
    );
    return {
      jobs: data.content.map((j) => ({
        id: j.id,
        title: j.name,
        company: source.name,
        location: j.location.city ?? 'UNKNOWN',
        country: j.location.country?.toUpperCase(),
        description: '',
        url: `https://jobs.smartrecruiters.com/${board}/${j.id}`,
        publishedAt: j.releasedDate,
      })),
      next:
        cursor + data.content.length < data.totalFound && data.content.length > 0
          ? cursor + 100
          : null,
    };
  }
  const jobs = await listATS(source, transport);
  return {
    jobs: jobs.slice(cursor, cursor + 100),
    next: cursor + 100 < jobs.length ? cursor + 100 : null,
  };
}
export async function hydrateJob(source: Source, id: string, transport: JSONTransport = getJSON) {
  const board = boardSchema.parse(source.board);
  if (source.provider === 'greenhouse') {
    const data = z
      .object({
        content: z.string(),
        first_published: z.string().optional(),
        updated_at: z.string().optional(),
      })
      .parse(
        await transport(
          `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${encodeURIComponent(id)}`,
        ),
      );
    return {
      description: data.content,
      publishedAt: data.first_published ?? null,
      updatedAt: data.updated_at ?? null,
      applyUrl: null,
    };
  }
  if (source.provider === 'smartrecruiters') {
    const data = z
      .object({
        jobAd: z.object({
          sections: z.record(z.string(), z.object({ text: z.string().optional() })),
        }),
        applyUrl: z.string().optional(),
      })
      .parse(
        await transport(
          `https://api.smartrecruiters.com/v1/companies/${board}/postings/${encodeURIComponent(id)}`,
        ),
      );
    return {
      description: Object.values(data.jobAd.sections)
        .map((s) => s.text ?? '')
        .join('\n'),
      publishedAt: null,
      updatedAt: null,
      applyUrl: data.applyUrl ?? null,
    };
  }
  return null;
}
