import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { Repository, localTransaction, tableNames } from '../src/lib/server/repository';
import { defaultSettings } from '../src/lib/domain';
import { normalize } from '../src/lib/discovery/normalize';
const mocks = vi.hoisted(() => ({ models: vi.fn(), parse: vi.fn(), keys: [] as string[] }));
vi.mock('openai', () => ({
  default: class {
    apiKey: string;
    models = { retrieve: mocks.models };
    responses = { parse: mocks.parse };
    constructor(options: { apiKey: string }) {
      this.apiKey = options.apiKey;
      mocks.keys.push(options.apiKey);
    }
  },
}));
import { structuredCall, publicPayload, makeClient, analyzeJob } from '../src/lib/ai/clients';
import { AIExecutionError } from '../src/lib/ai/errors';
import { freeConfirmed } from '../src/lib/ai/budget';
const ws = randomUUID(),
  repo = new Repository(ws, null),
  schema = z.object({ answer: z.string() }).strict();
beforeEach(() => {
  vi.stubEnv('OPENAI_PUBLIC_ANALYSIS_API_KEY', 'fake-public');
  vi.stubEnv('OPENAI_PRIVATE_CV_API_KEY', 'fake-private');
  vi.stubEnv('PRIVATE_SHARING_OFF_CONFIRMED', 'true');
  vi.stubEnv('ORG_SELECTED_PROJECTS_CONFIRMED', 'true');
  vi.stubEnv('OPENAI_KEY_MODE', 'isolated');
  vi.stubEnv('PUBLIC_SHARING_CONFIRMED', 'false');
  mocks.keys.length = 0;
  mocks.models.mockReset().mockResolvedValue({});
  mocks.parse.mockReset().mockResolvedValue({
    id: randomUUID(),
    output_parsed: { answer: 'ok' },
    usage: {
      input_tokens: 100,
      output_tokens: 20,
      total_tokens: 120,
      output_tokens_details: { reasoning_tokens: 5 },
    },
  });
});
it('explicit shared key requires sharing OFF and never enables free incentives', async () => {
  vi.stubEnv('OPENAI_PRIVATE_CV_API_KEY', 'fake-public');
  expect(() => makeClient('PRIVATE')).toThrow('osobne klucze');
  vi.stubEnv('OPENAI_KEY_MODE', 'shared');
  await structuredCall(
    repo,
    { ...defaultSettings, paidEnabled: true },
    'PRIVATE',
    1,
    schema,
    'prompt',
    { cv: 'private' },
    200,
  );
  expect(mocks.keys).toEqual(['fake-public']);
  vi.stubEnv('FREE_ENROLLMENT_CONFIRMED', 'true');
  vi.stubEnv('FREE_USAGE_TEST_CONFIRMED', 'true');
  vi.stubEnv('PUBLIC_SHARING_CONFIRMED', 'true');
  expect(freeConfirmed()).toBe(false);
  expect(() => makeClient('PRIVATE')).toThrow('udostępnianie');
  vi.stubEnv('PUBLIC_SHARING_CONFIRMED', 'false');
  vi.stubEnv('PRIVATE_SHARING_OFF_CONFIRMED', 'false');
  expect(() => makeClient('PUBLIC')).toThrow('wyłączenie udostępniania');
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await localTransaction((s) => {
    for (const t of tableNames)
      (s[t] as { workspace_id: string }[]) = s[t].filter((r) => r.workspace_id !== ws);
  });
});
it('private Responses integration selects Luna/private key, uses strict schema/store false and records reported usage', async () => {
  expect(
    await structuredCall(
      repo,
      { ...defaultSettings, paidEnabled: true },
      'PRIVATE',
      1,
      schema,
      'private prompt',
      { cv: 'PRIVATE DOCUMENT' },
      200,
    ),
  ).toEqual({ answer: 'ok' });
  expect(mocks.keys).toEqual(['fake-private']);
  expect(mocks.models).toHaveBeenCalledWith('gpt-5.6-luna');
  expect(mocks.parse.mock.calls[0][0]).toMatchObject({
    model: 'gpt-5.6-luna',
    store: false,
    max_output_tokens: 200,
    text: { format: { type: 'json_schema', strict: true } },
  });
  const usage = (await repo.list('usage_events'))[0];
  expect(usage).toMatchObject({
    project: 'PRIVATE',
    input: 100,
    output: 20,
    total: 120,
    reasoning: 5,
    freeExpected: false,
    providerBilledCost: null,
  });
});
it('unavailable private model fails clearly and never calls public client', async () => {
  mocks.models.mockRejectedValue(new Error('no model'));
  await expect(
    structuredCall(
      repo,
      { ...defaultSettings, paidEnabled: true },
      'PRIVATE',
      1,
      schema,
      'prompt',
      { cv: 'private' },
    ),
  ).rejects.toThrow('Brak automatycznego zastępstwa');
  expect(mocks.parse).not.toHaveBeenCalled();
  expect(mocks.keys).toEqual(['fake-private']);
});
it('public operation rejects extra private fields at the SDK boundary', async () => {
  const job = normalize(
    {
      id: '1',
      title: 'Public role',
      company: 'Public company',
      description: 'Public vacancy',
      location: 'Zürich',
      url: 'https://example.invalid/role',
    },
    ws,
    'fixture',
  );
  await expect(
    structuredCall(repo, { ...defaultSettings, paidEnabled: true }, 'PUBLIC', 1, schema, 'prompt', {
      ...publicPayload(job),
      cv: 'PRIVATE DOCUMENT',
    }),
  ).rejects.toThrow();
  expect(mocks.parse).not.toHaveBeenCalled();
});
it('second public pass uses review model and separate public credential', async () => {
  const job = normalize(
    {
      id: '1',
      title: 'Public role',
      company: 'Public company',
      description: 'Public vacancy',
      location: 'Zürich',
      url: 'https://example.invalid/role',
    },
    ws,
    'fixture',
  );
  await structuredCall(
    repo,
    { ...defaultSettings, paidEnabled: true },
    'PUBLIC',
    2,
    schema,
    'independent prompt',
    publicPayload(job),
    200,
  );
  expect(mocks.keys).toEqual(['fake-public']);
  expect(mocks.models).toHaveBeenCalledWith('gpt-5.4');
  expect(mocks.parse.mock.calls[0][0].input).not.toContain('PRIVATE');
});
it('ambiguous provider failure keeps reservation; malformed output still records usage', async () => {
  mocks.parse.mockRejectedValueOnce(new Error('timeout'));
  await expect(
    structuredCall(
      repo,
      { ...defaultSettings, paidEnabled: true },
      'PRIVATE',
      1,
      schema,
      'prompt',
      { cv: 'private' },
      200,
    ),
  ).rejects.toThrow('rezerwacja zachowana');
  expect((await repo.list('budget_reservations'))[0].status).toBe('RESERVED');
  mocks.parse.mockResolvedValueOnce({
    id: randomUUID(),
    output_parsed: null,
    usage: { input_tokens: 10, output_tokens: 3, total_tokens: 13 },
  });
  await expect(
    structuredCall(
      repo,
      { ...defaultSettings, paidEnabled: true },
      'PRIVATE',
      1,
      schema,
      'prompt',
      { cv: 'private' },
      200,
    ),
  ).rejects.toThrow('zużycie zapisano');
  expect((await repo.list('usage_events'))[0].total).toBe(13);
});
it.each(['Invented qualification', 'German A2', ''])(
  'rejects unsupported public evidence %j after recording a single call',
  async (quote) => {
    const job = normalize(
      {
        id: 'evidence',
        title: 'Office Assistant',
        company: 'Fictional employer',
        description: 'English sufficient. Light work. 100% employment.',
        location: 'Zürich',
        url: 'https://example.invalid/evidence',
      },
      ws,
      'Fixture',
    );
    mocks.parse.mockResolvedValueOnce({
      id: randomUUID(),
      output_parsed: {
        confidence: 80,
        german: 'ENGLISH_SUFFICIENT',
        english: 'English',
        physical: 'LIGHT',
        workloadMin: 100,
        workloadMax: 100,
        software: [],
        blocking: [],
        strengths: [],
        risks: [],
        missing: [],
        justification: 'Fikcyjny wynik',
        evidence: [{ field: 'language', quote }],
      },
      usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15 },
    });
    await expect(
      analyzeJob(repo, { ...defaultSettings, paidEnabled: true }, job, 1),
    ).rejects.toBeInstanceOf(AIExecutionError);
    expect(mocks.parse).toHaveBeenCalledTimes(1);
    expect((await repo.list('usage_events'))[0].total).toBe(15);
    expect((await repo.list('budget_reservations'))[0].status).toBe('SETTLED');
    expect(await repo.list('job_evaluation_passes')).toHaveLength(0);
    expect(mocks.parse.mock.calls[0][0].instructions).toContain(
      'Do not quote the anonymous constraints',
    );
  },
);
