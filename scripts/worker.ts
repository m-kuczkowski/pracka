import { Repository } from '../src/lib/server/repository';
import { serviceClient } from '../src/lib/server/auth';
import { demoMode, required } from '../src/lib/server/config';
import { WORKSPACE_DEMO } from '../src/lib/domain';
import { work } from '../src/lib/server/pipeline';
const repo = new Repository(
  demoMode() ? WORKSPACE_DEMO : required('WORKSPACE_ID'),
  demoMode() ? null : serviceClient(),
);
const once = process.argv.includes('--once');
do {
  try {
    const result = await work(repo, 2);
    if (result.processed)
      console.log('Zakończone zadania:', result.processed, 'pozostało:', result.pending);
  } catch {
    console.error('Worker: błąd infrastruktury; ponowienie za 5 s');
  }
  if (!once) await new Promise((r) => setTimeout(r, 5000));
} while (!once);
