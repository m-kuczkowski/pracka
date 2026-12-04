import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (process.env.DEMO_MODE === 'true' && !process.env.VERCEL) {
    if (!['localhost', '127.0.0.1'].includes(request.nextUrl.hostname))
      return new NextResponse('DEMO jest dostępne wyłącznie lokalnie', { status: 403 });
    return response;
  }
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) return response;
  const db = createServerClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cs) => {
        cs.forEach((c) => request.cookies.set(c.name, c.value));
        response = NextResponse.next({ request });
        cs.forEach((c) =>
          response.cookies.set(c.name, c.value, {
            ...c.options,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
          }),
        );
      },
    },
  });
  await db.auth.getClaims();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|fonts).*)'] };
