import { mkdir, writeFile } from 'node:fs/promises';
import { makeClient } from '../src/lib/ai/clients';
import { required } from '../src/lib/server/config';
import { serviceClient } from '../src/lib/server/auth';
import { Repository, row } from '../src/lib/server/repository';
import { getSettings } from '../src/lib/server/seed';
import { reserve, settle, modelPrices } from '../src/lib/ai/budget';
if (!process.argv.includes('--confirm-one-potentially-billed-call'))
  throw new Error('Wymagany jawny argument --confirm-one-potentially-billed-call');
if (
  process.env.PUBLIC_SHARING_CONFIRMED !== 'true' ||
  process.env.FREE_ENROLLMENT_CONFIRMED !== 'true'
)
  throw new Error('Najpierw potwierdź projekt publiczny i rejestrację w programie');
const repo = new Repository(required('WORKSPACE_ID'), serviceClient()),
  settings = await getSettings(repo),
  model = process.env.OPENAI_PUBLIC_MINI_MODEL ?? 'gpt-5.4-mini',
  price = modelPrices[model];
if (!price) throw new Error('Brak cennika modelu');
if (model !== 'gpt-5.4-mini' || (3000 * Math.max(price.input, price.output)) / 1000000 > 0.02)
  throw new Error('Test obejmuje tylko gpt-5.4-mini z rezerwacją do 0,02 USD.');
if ((await repo.list('usage_events')).some((u) => u.model === model))
  throw new Error('Test mini został już zapisany; nie ponawiaj płatnego wywołania.');
const client = makeClient('PUBLIC');
await client.models.retrieve(model);
const reservation = await reserve(
  repo,
  'GROUP_B',
  3000,
  (3000 * price.output) / 1000000,
  settings.groupB,
  Math.min(settings.monthlyPublicUSD, 0.02),
);
const response = await client.responses
  .create({
    model,
    store: false,
    input: 'Public synthetic test: reply OK. No personal data.',
    max_output_tokens: 32,
    reasoning: { effort: 'none' },
  })
  .catch(() => {
    throw new Error(
      'Test OpenAI nie powiódł się; rezerwacja zachowana. Nie ponawiaj przed sprawdzeniem Usage Dashboard.',
    );
  });
const u = response.usage;
const usage = {
  ...row(repo.workspaceId),
  model,
  project: 'PUBLIC' as const,
  requestId: response.id,
  input: u?.input_tokens ?? 3000,
  output: u?.output_tokens ?? 0,
  reasoning: u?.output_tokens_details?.reasoning_tokens ?? 0,
  total: u?.total_tokens ?? 3000,
  estimatedCost: u
    ? (u.input_tokens * price.input + u.output_tokens * price.output) / 1000000
    : reservation.cost,
  freeExpected: false,
  providerBilledCost: null,
};
await settle(repo, reservation, usage);
await mkdir('.data', { recursive: true });
await writeFile(
  '.data/public-incentive-test.json',
  JSON.stringify(
    {
      checkedAt: new Date().toISOString(),
      providerCreatedAt: new Date(response.created_at * 1000).toISOString(),
      model,
      responseId: response.id,
      outputMatches: response.output_text.trim() === 'OK',
      status: response.status,
      usage,
      approvedMaximumUSD: 0.02,
      providerBillingConfirmed: false,
      freeUsageConfirmed: false,
    },
    null,
    2,
  ),
  { mode: 0o600 },
);
console.log(
  'Zapisano testowy request ID:',
  response.id,
  'Sprawdź incentive tier w Usage Dashboard przed ustawieniem FREE_USAGE_TEST_CONFIRMED=true.',
);
