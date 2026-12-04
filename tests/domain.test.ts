import { describe, it, expect } from 'vitest';
import {
  normalize,
  evaluate,
  duplicate,
  DuplicateIndex,
  canonicalUrl,
  language,
  workload,
  permitRisk,
  dateOrNull,
  cleanText,
} from '../src/lib/discovery/normalize';
import { defaultSettings, cvContentSchema } from '../src/lib/domain';
import { validateCV } from '../src/lib/cv/integrity';
import { utcDay, maxTokenEstimate } from '../src/lib/ai/budget';
import { safeUrl, publicAddress } from '../src/lib/discovery/http';
import { cronAuthorized, sameOrigin } from '../src/lib/server/auth';
import { demoMode, allowlist } from '../src/lib/server/config';
import { zurichDate, buildReport } from '../src/lib/server/pipeline';
const raw = {
  id: '1',
  title: 'Packaging Assistant 100%',
  company: 'Fictional Demo',
  location: 'Thalwil',
  description: 'English sufficient. Light work. Permanent. Rotating shifts.',
  url: 'https://example.invalid/jobs/1',
};
const good = () => ({
  ...normalize(raw, '00000000-0000-4000-8000-000000000001', 'fixture'),
  linkStatus: 'VERIFIED' as const,
});
describe('normalizacja i wymagania', () => {
  it('zachowuje nieznaną datę, kraj i pola', () => {
    const job = normalize({ ...raw, location: 'Unknown city', description: '' }, 'w', 'fixture');
    expect(job.country).toBeNull();
    expect(job.publishedAt).toBeNull();
    expect(job.shifts).toBeNull();
    expect(job.german).toBe('UNKNOWN');
  });
  it('nie myli daty modyfikacji z publikacją', () => {
    const job = normalize({ ...raw, updatedAt: '2026-10-10' }, 'w', 'fixture');
    expect(job.publishedAt).toBeNull();
    expect(job.freshness).toBe('NEWLY_DISCOVERED');
  });
  it('usuwa tracking, zachowuje identyfikatory roli', () => {
    expect(canonicalUrl('https://example.invalid/job?id=1&utm_source=x#top')).toBe(
      'https://example.invalid/job?id=1',
    );
    expect(() => canonicalUrl('javascript:alert(1)')).toThrow();
  });
  it('rozróżnia zakres i niepełny etat', () => {
    expect(workload('80–100%')).toEqual({ min: 80, max: 100 });
    expect(workload('80% only')).toEqual({ min: 80, max: 80 });
    expect(workload('Full-time')).toEqual({ min: 100, max: 100 });
    expect(workload('Not disclosed')).toEqual({ min: null, max: null });
  });
  it.each([
    ['Deutsch A2', 'A1/A2'],
    ['Grundkenntnisse Deutsch', 'A1/A2'],
    ['German B1', 'B1'],
    ['Fluent German', 'B2/C1'],
    ['English sufficient', 'ENGLISH_SUFFICIENT'],
    ['Gute Deutschkenntnisse', 'GUTE_DEUTSCHKENNTNISSE'],
  ])('język %s', (text, result) => expect(language(text)).toBe(result));
  it('istniejące pozwolenie to ryzyko, EU bez pozwolenia nie jest blokadą', () => {
    expect(permitRisk('Existing work permit required')).toBe(true);
    expect(permitRisk('EU citizens welcome')).toBe(false);
    const job = evaluate(good(), defaultSettings);
    expect(job.recommendation).toBe('APPLY');
  });
  it.each([
    'Heavy lifting 30 kg.',
    '12 hour shifts.',
    'Fluent German.',
    'Senior manager.',
    '80% only.',
    'Construction labor.',
    '5 years experience required.',
  ])('twarde wykluczenie %s', (description) => {
    const j = normalize({ ...raw, title: 'Assistant', description }, 'w', 'fixture');
    const result = evaluate({ ...j, linkStatus: 'VERIFIED' }, defaultSettings);
    expect(result.recommendation).toBe('SKIP');
    expect(result.score).toBeLessThanOrEqual(2);
  });
  it('brak narzędzi i linku blokuje silne zalecenie', () => {
    const j = evaluate({ ...good(), software: ['Figma'] }, defaultSettings);
    expect(j.score).toBeLessThan(7);
    expect(evaluate({ ...good(), linkStatus: 'UNVERIFIED' }, defaultSettings).score).toBeLessThan(
      7,
    );
  });
  it('nie scala różnych ról', () => {
    const a = good();
    expect(duplicate(a, { ...a, id: 'other' })).toBe(true);
    expect(
      duplicate(
        a,
        normalize(
          { ...raw, id: '2', title: 'Different job', url: 'https://example.invalid/jobs/2' },
          'w',
          'other',
        ),
      ),
    ).toBe(false);
  });
  it('dekoduje i usuwa aktywny HTML', () =>
    expect(cleanText('&lt;p&gt;Hello&lt;/p&gt;<script>alert(1)</script>')).toBe('Hello'));
  it('odrzuca daty względne i przyszłe', () => {
    expect(dateOrNull('yesterday')).toBeNull();
    expect(dateOrNull('2099-01-01')).toBeNull();
  });
});
describe('CV integralność', () => {
  const fact = {
    id: 'f',
    kind: 'SKILL' as const,
    value: 'Organizacja dokumentów',
    source: 'verified CV',
    verified: true,
    verifiedAt: '2026-10-11',
  };
  const content = cvContentSchema.parse({
    name: 'DEMO',
    contact: 'example.invalid',
    summary: '',
    sections: [{ heading: 'Umiejętności', bullets: [{ text: fact.value, factIds: ['f'] }] }],
  });
  it('akceptuje wyłącznie potwierdzoną treść', () =>
    expect(validateCV(content, [fact])).toEqual([]));
  it('odrzuca zmyślone narzędzia i niewidoczny tekst', () => {
    expect(
      validateCV(
        {
          ...content,
          sections: [
            {
              heading: 'Umiejętności',
              bullets: [{ text: 'Adobe Photoshop expert', factIds: ['f'] }],
            },
          ],
        },
        [fact],
      ),
    ).not.toEqual([]);
    expect(validateCV({ ...content, summary: '\u200b' }, [fact])).not.toEqual([]);
  });
  it('odrzuca cofniętą weryfikację i zmianę danych osobowych', () => {
    expect(validateCV(content, [{ ...fact, verified: false }])).not.toEqual([]);
    expect(validateCV({ ...content, name: 'Invented' }, [fact], content)).not.toEqual([]);
  });
});
describe('granice bezpieczeństwa i harmonogram', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.1',
    '192.168.1.1',
    '169.254.169.254',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
  ])('blokuje prywatny IP %s', (ip) => expect(publicAddress(ip)).toBe(false));
  it('bezpieczny DNS i URL', () => {
    expect(publicAddress('8.8.8.8')).toBe(true);
    expect(() => safeUrl('https://api.lever.co@127.0.0.1/a', ['api.lever.co'])).toThrow();
    expect(() => safeUrl('https://api.lever.co:444/a', ['api.lever.co'])).toThrow();
    expect(() => safeUrl('file:///etc/passwd', [])).toThrow();
  });
  it('cron odrzuca brak, pusty i zły sekret', () => {
    delete process.env.CRON_SECRET;
    expect(cronAuthorized(new Request('https://example.invalid'))).toBe(false);
    process.env.CRON_SECRET = 'x'.repeat(32);
    expect(
      cronAuthorized(
        new Request('https://example.invalid', { headers: { Authorization: 'Bearer wrong' } }),
      ),
    ).toBe(false);
    expect(
      cronAuthorized(
        new Request('https://example.invalid', {
          headers: { Authorization: 'Bearer ' + 'x'.repeat(32) },
        }),
      ),
    ).toBe(true);
  });
  it('CSRF wymaga identycznego origin', () =>
    expect(() =>
      sameOrigin(
        new Request('https://example.invalid', { headers: { Origin: 'https://attacker.invalid' } }),
      ),
    ).toThrow());
  it('DEMO nie może działać na Vercel', () => {
    process.env.VERCEL = '1';
    expect(demoMode()).toBe(false);
    delete process.env.VERCEL;
  });
  it('allowlista dopuszcza start z jednym adminem i blokuje duplikaty oraz trzecie konto', () => {
    const original = process.env.WORKSPACE_ALLOWED_USER_IDS;
    process.env.WORKSPACE_ALLOWED_USER_IDS = '';
    expect(() => allowlist()).toThrow();
    const one = '20000000-0000-4000-8000-000000000001';
    process.env.WORKSPACE_ALLOWED_USER_IDS = one;
    expect(allowlist()).toEqual([one]);
    process.env.WORKSPACE_ALLOWED_USER_IDS = one + ',' + one;
    expect(() => allowlist()).toThrow();
    process.env.WORKSPACE_ALLOWED_USER_IDS = [
      one,
      '20000000-0000-4000-8000-000000000002',
      '20000000-0000-4000-8000-000000000003',
    ].join(',');
    expect(() => allowlist()).toThrow();
    if (original === undefined) delete process.env.WORKSPACE_ALLOWED_USER_IDS;
    else process.env.WORKSPACE_ALLOWED_USER_IDS = original;
  });
  it('reset tokenów dokładnie 00:00 UTC', () => {
    expect(utcDay(new Date('2026-10-10T23:59:59Z'))).toBe('2026-10-10');
    expect(utcDay(new Date('2026-10-11T00:00:00Z'))).toBe('2026-10-11');
    expect(maxTokenEstimate('ż', 100)).toBeGreaterThan(100);
  });
  it('Europe/Zurich i zmiana czasu', () => {
    expect(zurichDate(new Date('2026-07-01T22:30:00Z'))).toBe('2026-07-02');
    expect(zurichDate(new Date('2026-12-01T22:30:00Z'))).toBe('2026-12-01');
  });
  it('raport bez wartościowych ofert ma dokładną treść', () =>
    expect(buildReport([], '2026-10-11')).toBe(
      'No worthwhile new vacancies found in the last 24 hours.',
    ));
});

describe('DuplicateIndex', () => {
  it('returns the same first match as a linear duplicate() scan', () => {
    const ws = '00000000-0000-4000-8000-000000000001';
    const base = normalize(raw, ws, 'fixture');
    const jobs = [
      {
        ...normalize({ ...raw, id: '2', url: 'https://example.invalid/jobs/2' }, ws, 'other'),
        id: 'a',
      },
      { ...base, id: 'b', sourceJobId: 'x', canonicalUrl: 'https://example.invalid/x' },
      { ...base, id: 'c' },
      {
        ...base,
        id: 'd',
        source: 'third',
        sourceJobId: 'y',
        canonicalUrl: 'https://example.invalid/y',
        contentHash: 'changed',
      },
    ];
    const index = new DuplicateIndex(jobs);
    const probes = [
      base,
      { ...base, source: 'unknown', sourceJobId: 'z', canonicalUrl: 'https://example.invalid/z' },
      {
        ...base,
        source: 'third',
        sourceJobId: 'y',
        canonicalUrl: 'https://example.invalid/q',
        contentHash: 'q',
      },
      {
        ...base,
        source: 'none',
        sourceJobId: 'n',
        canonicalUrl: 'https://example.invalid/n',
        contentHash: 'n',
      },
    ];
    for (const probe of probes)
      expect(index.find(probe)?.id).toBe(jobs.find((j) => duplicate(j, probe))?.id);
  });
  it('drops stale keys after an in-place update', () => {
    const ws = '00000000-0000-4000-8000-000000000001';
    const job = { ...normalize(raw, ws, 'fixture'), id: 'a' };
    const index = new DuplicateIndex([job]);
    index.add({ ...job, contentHash: 'new' });
    const probe = {
      ...job,
      source: 'other',
      sourceJobId: 'o',
      canonicalUrl: 'https://example.invalid/o',
    };
    expect(index.find(probe)).toBeUndefined();
  });
});
