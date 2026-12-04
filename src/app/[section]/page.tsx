import { notFound } from 'next/navigation';
import { Screen } from '@/components/screen';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!['jobs', 'cvs', 'applications', 'reports', 'sources', 'costs', 'settings'].includes(section))
    notFound();
  return <Screen section={section} />;
}
