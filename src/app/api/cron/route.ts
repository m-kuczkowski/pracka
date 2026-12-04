import { NextResponse } from 'next/server';
import { cronAuthorized, serviceClient } from '@/lib/server/auth';
import { required, demoMode } from '@/lib/server/config';
import { Repository } from '@/lib/server/repository';
import { enqueueRun, work, zurichDate } from '@/lib/server/pipeline';
import { getSettings } from '@/lib/server/seed';
export const maxDuration = 300;
export async function GET(request: Request) {
  if (!cronAuthorized(request) || demoMode())
    return NextResponse.json({ error: 'Brak dostępu' }, { status: 401 });
  try {
    const repo = new Repository(required('WORKSPACE_ID'), serviceClient());
    const mode = new URL(request.url).searchParams.get('mode');
    if (mode !== 'worker') {
      const settings = await getSettings(repo);
      if (settings.dailyEnabled && !settings.paused) {
        const weekday = new Intl.DateTimeFormat('en-US', {
          timeZone: 'Europe/Zurich',
          weekday: 'short',
        }).format(new Date());
        await enqueueRun(
          repo,
          weekday === 'Sun' ? 'BACKFILL' : 'DAILY',
          'scheduled:' + zurichDate(),
        );
      }
    }
    return NextResponse.json(await work(repo, 2));
  } catch {
    return NextResponse.json({ error: 'Błąd pracy kolejki' }, { status: 503 });
  }
}
