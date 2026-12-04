import { mkdir, writeFile } from 'node:fs/promises';
import { analyzeJob } from '../src/lib/ai/clients';
import { serviceClient } from '../src/lib/server/auth';
import { required } from '../src/lib/server/config';
import { Repository, row } from '../src/lib/server/repository';
import { getSettings } from '../src/lib/server/seed';
import { freeConfirmed } from '../src/lib/ai/budget';

if (!process.argv.includes('--confirm-one-public-call-up-to-0.05-usd'))
  throw new Error('Wymagana jawna zgoda --confirm-one-public-call-up-to-0.05-usd.');
if (!freeConfirmed()) throw new Error('Najpierw potwierdź publiczny program incentive.');
if (
  !['shared', 'isolated'].includes(process.env.OPENAI_KEY_MODE ?? '') ||
  process.env.PRIVATE_SHARING_OFF_CONFIRMED !== 'true' ||
  process.env.ORG_SELECTED_PROJECTS_CONFIRMED !== 'true'
)
  throw new Error('Najpierw potwierdź sharing OFF projektu CV i wybór projektów w organizacji.');
if (process.env.OPENAI_PUBLIC_MINI_MODEL !== 'gpt-5.4-mini')
  throw new Error('Test obejmuje wyłącznie zatwierdzony model gpt-5.4-mini.');
const repo = new Repository(required('WORKSPACE_ID'), serviceClient());
await repo.exclusive('launch-ai-test', async () => {
  const job = (await repo.list('jobs')).find((j) => !j.demo && j.source === 'Scandit');
  if (!job) throw new Error('Brak rzeczywistej publicznej oferty Scandit.');
  if (
    (await repo.list('job_evaluation_passes')).some(
      (p) => p.jobId === job.id && p.hash === job.contentHash && p.pass === 1,
    )
  )
    throw new Error('Oferta ma już ocenę; bez ponawiania płatnego testu.');
  if ((await repo.list('budget_reservations')).some((r) => r.status === 'RESERVED'))
    throw new Error('Nierozliczona rezerwacja — sprawdź dostawcę przed nowym testem.');
  if ((await repo.list('usage_events')).filter((u) => u.model === 'gpt-5.4-mini').length > 1)
    throw new Error('Po teście syntetycznym zapisano już wywołanie mini; nie ponawiaj testu.');
  const settings = await getSettings(repo);
  const result = await analyzeJob(
    repo,
    {
      ...settings,
      paused: false,
      paidEnabled: false,
      monthlyPublicUSD: Math.min(settings.monthlyPublicUSD, 0.05),
    },
    job,
    1,
  );
  await repo.save('job_evaluation_passes', {
    ...row(repo.workspaceId),
    jobId: job.id,
    hash: job.contentHash,
    pass: 1,
    model: 'gpt-5.4-mini',
    result,
  });
  const usage = (await repo.list('usage_events')).filter((u) => u.model === 'gpt-5.4-mini').at(-1);
  await mkdir('.data', { recursive: true });
  await writeFile(
    '.data/first-ai-check.json',
    JSON.stringify(
      {
        checkedAt: new Date().toISOString(),
        jobId: job.id,
        model: 'gpt-5.4-mini',
        schemaValidated: true,
        evidenceValidated: true,
        usage,
        approvedMaximumUSD: 0.05,
        generalPaidOperationsRemainDisabled: !settings.paidEnabled,
        autoCV: settings.autoCV,
      },
      null,
      2,
    ),
    { mode: 0o600 },
  );
  console.log(
    JSON.stringify({
      model: 'gpt-5.4-mini',
      schemaValidated: true,
      evidenceValidated: true,
      totalTokens: usage?.total,
      estimatedCostUSD: usage?.estimatedCost,
      freeExpected: usage?.freeExpected,
      generalPaidOperationsRemainDisabled: !settings.paidEnabled,
    }),
  );
});
