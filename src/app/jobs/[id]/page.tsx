import { Screen } from '@/components/screen';
export const dynamic = 'force-dynamic';
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <Screen section="job-detail" id={(await params).id} />;
}
