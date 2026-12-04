import { describe, it, expect } from 'vitest';
import fixtures from './fixtures/ats.json';
import brave from './fixtures/brave.json';
import { listATS, listATSPage, searchBrave, rotatedQueries } from '../src/lib/discovery/adapters';
import { getCommute } from '../src/lib/discovery/commute';
import { row } from '../src/lib/server/repository';
import type { Source } from '../src/lib/domain';
function source(provider: Source['provider']): Source {
  return {
    ...row('w'),
    name: 'Fictional Demo',
    provider,
    board: 'fictional',
    careersUrl: '',
    enabled: true,
    verified: true,
    status: 'HEALTHY',
    lastSuccess: null,
    lastCheck: null,
    error: null,
    jobsFound: 0,
    industry: 'DEMO',
    location: 'CH',
  };
}
describe('publiczne adaptery — fikcyjne fixtures', () => {
  it.each(['greenhouse', 'lever', 'ashby', 'smartrecruiters'] as const)(
    '%s normalizuje dokumentowane odpowiedzi',
    async (provider) => {
      const calls: string[] = [];
      const jobs = await listATS(source(provider), async (url) => {
        calls.push(url);
        return provider === 'smartrecruiters' && url.endsWith('/fictional-1')
          ? fixtures.smartDetail
          : fixtures[provider];
      });
      expect(jobs).toHaveLength(1);
      expect(jobs[0].company).toBe('Fictional Demo');
      expect(jobs[0].url).toMatch(/^https:/);
      expect(calls.length).toBeGreaterThan(0);
    },
  );
  it('Lever paginuje bez utraty ofert', async () => {
    let calls = 0;
    const jobs = await listATS(source('lever'), async () => {
      calls++;
      return calls === 1 ? Array.from({ length: 100 }, () => fixtures.lever[0]) : [];
    });
    expect(calls).toBe(2);
    expect(jobs).toHaveLength(100);
  });
  it('Greenhouse feed processing is checkpointed in batches of 100', async () => {
    const transport = async () => ({
      jobs: Array.from({ length: 150 }, (_, id) => ({ ...fixtures.greenhouse.jobs[0], id })),
    });
    const first = await listATSPage(source('greenhouse'), 0, transport),
      second = await listATSPage(source('greenhouse'), 100, transport);
    expect(first.jobs).toHaveLength(100);
    expect(first.next).toBe(100);
    expect(second.jobs).toHaveLength(50);
    expect(second.next).toBeNull();
    expect(second.jobs[0].id).toBe('100');
  });
  it('nie wywołuje niezweryfikowanej tablicy', async () =>
    expect(listATS({ ...source('greenhouse'), verified: false })).rejects.toThrow());
  it('Brave używa nagłówka, ograniczeń i nie wymyśla daty publikacji', async () => {
    const result = await searchBrave('Office Thalwil', 7, 'fake-key', async (url, headers) => {
      expect(new URL(url).searchParams.get('freshness')).toBe('pw');
      expect(headers?.['X-Subscription-Token']).toBe('fake-key');
      return brave;
    });
    expect(result.more).toBe(false);
    expect(result.results[0]).not.toHaveProperty('publishedAt');
  });
  it('rotuje zapytania niemieckie i angielskie', () => {
    expect(rotatedQueries(1, 60)).toHaveLength(60);
    expect(rotatedQueries(1, 2)).not.toEqual(rotatedQueries(2, 2));
  });
  it('wyciąga prawdziwy czas, piesze odcinki i przesiadki', async () => {
    const result = await getCommute('Thalwil', 'Horgen', '08:00', async () => ({
      connections: [
        {
          duration: '00d00:23:00',
          transfers: 1,
          from: { departure: '2026-10-11T07:30:00+02:00' },
          to: { arrival: '2026-10-11T07:53:00+02:00' },
          sections: [{ walk: { duration: 180 } }],
        },
      ],
    }));
    expect(result.minutes).toBe(23);
    expect(result.walkingMinutes).toBe(3);
    expect(result.shiftCompatible).toBe(true);
  });
  it('brak połączeń nie daje fikcyjnego dojazdu', async () =>
    expect(
      (await getCommute('Unknown', 'Unknown', undefined, async () => ({ connections: [] })))
        .minutes,
    ).toBeNull());
});
