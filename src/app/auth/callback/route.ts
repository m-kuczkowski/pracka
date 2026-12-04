import { NextResponse } from 'next/server';
import { supabaseSession } from '@/lib/server/auth';
export async function GET(request: Request) {
  const url = new URL(request.url),
    code = url.searchParams.get('code'),
    token = url.searchParams.get('token_hash'),
    type = url.searchParams.get('type');
  const db = await supabaseSession();
  if (code) {
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(url.searchParams.get('recovery') ? '/login?recovery=true' : '/', url.origin),
      );
  }
  if (token && (type === 'invite' || type === 'recovery')) {
    const { error } = await db.auth.verifyOtp({ token_hash: token, type });
    if (!error) return NextResponse.redirect(new URL('/login?recovery=true', url.origin));
  }
  return NextResponse.redirect(new URL('/login?error=callback', url.origin));
}
