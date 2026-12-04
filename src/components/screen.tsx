import { redirect } from 'next/navigation';
import { loadData } from '@/lib/server/data';
import { AccessError } from '@/lib/server/auth';
import { AppShell } from './app-shell';
export async function Screen({ section = 'dashboard', id }: { section?: string; id?: string }) {
  let data;
  try {
    data = await loadData();
  } catch (e) {
    if (e instanceof AccessError) redirect('/login');
    throw e;
  }
  return <AppShell key={section + id} initialData={data} section={section} entityId={id} />;
}
