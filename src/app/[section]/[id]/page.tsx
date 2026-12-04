import { Screen } from '@/components/screen';
import { notFound } from 'next/navigation';
export const dynamic = 'force-dynamic';
export default async function Page({
  params,
}: {
  params: Promise<{ section: string; id: string }>;
}) {
  const { section, id } = await params;
  if (section !== 'cvs') notFound();
  return <Screen section="cv-detail" id={id} />;
}
