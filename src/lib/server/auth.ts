import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { demoMode, required, allowlist } from './config';
import { WORKSPACE_DEMO } from '../domain';
export class AccessError extends Error {
  constructor(
    message = 'Brak dostępu',
    public status = 401,
  ) {
    super(message);
  }
}
export async function supabaseSession() {
  const jar = await cookies();
  return createServerClient(required('SUPABASE_URL'), required('SUPABASE_ANON_KEY'), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (cs) => {
        try {
          cs.forEach((c) =>
            jar.set(c.name, c.value, {
              ...c.options,
              httpOnly: true,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax',
            }),
          );
        } catch {
          /* Server components cannot update cookies; proxy refreshes them. */
        }
      },
    },
  });
}
export function serviceClient() {
  return createClient(required('SUPABASE_URL'), required('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
export async function requireMember(admin = false) {
  if (demoMode()) {
    const jar = await cookies();
    if (jar.get('jobpilot-demo')?.value !== 'local-demo') throw new AccessError();
    return { workspaceId: WORKSPACE_DEMO, userId: 'demo-admin', role: 'admin' as const, db: null };
  }
  const db = await supabaseSession();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  if (error || !user || !allowlist().includes(user.id)) throw new AccessError();
  const workspaceId = required('WORKSPACE_ID');
  const { data: member, error: membershipError } = await db
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', user.id)
    .eq('approved', true)
    .single();
  if (membershipError || !member || (admin && member.role !== 'admin'))
    throw new AccessError('Brak uprawnień', 403);
  return { workspaceId, userId: user.id, role: member.role as 'admin' | 'member', db };
}
export function cronAuthorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 32) return false;
  const expected = Buffer.from(`Bearer ${secret}`),
    actual = Buffer.from(request.headers.get('authorization') ?? '');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get('origin');
  if (!origin || origin !== new URL(process.env.APP_BASE_URL ?? request.url).origin)
    throw new AccessError('Nieprawidłowe źródło żądania', 403);
}
