import { NextResponse } from 'next/server';
import { z } from 'zod';
import { demoMode, allowlist } from '@/lib/server/config';
import { sameOrigin, supabaseSession, AccessError } from '@/lib/server/auth';
import { rateLimit } from '@/lib/server/rate-limit';
import { boundedBody } from '@/lib/server/request-body';
const schema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('demo') }),
  z.object({ action: z.literal('login'), email: z.email(), password: z.string().min(8).max(200) }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('recover'), email: z.email() }),
  z.object({ action: z.literal('password'), password: z.string().min(12).max(200) }),
]);
export async function POST(request: Request) {
  try {
    sameOrigin(request);
    await rateLimit('auth:' + (request.headers.get('x-forwarded-for') ?? 'local'), 8);
    const body = schema.parse(JSON.parse((await boundedBody(request, 10000)).toString()));
    if (body.action === 'demo') {
      if (!demoMode()) throw new AccessError();
      const response = NextResponse.json({ ok: true });
      response.cookies.set('jobpilot-demo', 'local-demo', {
        httpOnly: true,
        sameSite: 'strict',
        secure: false,
        maxAge: 86400,
        path: '/',
      });
      return response;
    }
    if (body.action === 'logout') {
      if (!demoMode()) await (await supabaseSession()).auth.signOut();
      const response = NextResponse.json({ ok: true });
      response.cookies.delete('jobpilot-demo');
      return response;
    }
    const db = await supabaseSession();
    if (body.action === 'recover') {
      await db.auth.resetPasswordForEmail(body.email, {
        redirectTo: new URL('/auth/callback?recovery=true', process.env.APP_BASE_URL).toString(),
      });
      return NextResponse.json({ ok: true });
    }
    if (body.action === 'password') {
      const {
        data: { user },
      } = await db.auth.getUser();
      if (!user || !allowlist().includes(user.id)) throw new AccessError();
      const { error } = await db.auth.updateUser({ password: body.password });
      if (error) throw new AccessError('Zmiana hasła nie powiodła się', 400);
      return NextResponse.json({ ok: true });
    }
    const { data, error } = await db.auth.signInWithPassword({
      email: body.email,
      password: body.password,
    });
    if (error || !data.user || !allowlist().includes(data.user.id)) {
      await db.auth.signOut();
      throw new AccessError('Niepoprawne dane lub brak zaproszenia');
    }
    const { data: member } = await db
      .from('workspace_members')
      .select('role')
      .eq('workspace_id', process.env.WORKSPACE_ID)
      .eq('user_id', data.user.id)
      .eq('approved', true)
      .single();
    if (!member) {
      await db.auth.signOut();
      throw new AccessError('Brak zatwierdzonego członkostwa');
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof AccessError ? e.message : 'Nie można wykonać operacji logowania' },
      { status: e instanceof AccessError ? e.status : 400 },
    );
  }
}
