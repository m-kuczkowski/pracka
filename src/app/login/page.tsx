import { Login } from '@/components/login';
import { demoMode } from '@/lib/server/config';
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ recovery?: string }>;
}) {
  const { recovery } = await searchParams;
  return <Login demo={demoMode()} recovery={recovery === 'true'} />;
}
