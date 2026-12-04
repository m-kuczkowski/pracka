import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { rootCertificates } from 'node:tls';
import { createClient } from '@supabase/supabase-js';
import { EnvHttpProxyAgent, fetch as undiciFetch } from 'undici';
import { FileBackend, ReviewError, type ReviewBackend } from './store';
import { SupabaseBackend } from './supabase';

type Env = Record<string, string | undefined>;
/**
 * Node's built-in fetch ignores HTTPS_PROXY. Behind a corporate proxy, requests go through an
 * env-aware agent; NODE_EXTRA_CA_CERTS is applied explicitly for TLS-intercepting proxies.
 */
function proxyFetch(env: Env): typeof fetch | undefined {
  if (!(env.HTTPS_PROXY || env.https_proxy)) return undefined;
  const extra = env.NODE_EXTRA_CA_CERTS ? readFileSync(env.NODE_EXTRA_CA_CERTS, 'utf8') : null;
  const tls = extra ? { ca: [...rootCertificates, extra] } : undefined;
  const dispatcher = new EnvHttpProxyAgent({ requestTls: tls, proxyTls: tls });
  return ((input: Parameters<typeof undiciFetch>[0], init?: Parameters<typeof undiciFetch>[1]) =>
    undiciFetch(input, { ...init, dispatcher })) as unknown as typeof fetch;
}
function client(env: Env) {
  return createClient(env.SUPABASE_URL!, env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: proxyFetch(env) },
  });
}

/**
 * Supabase is the default so both computers share one state. A local directory is used only
 * when REVIEW_BACKEND=file is set explicitly (single computer, tests).
 */
export function reviewBackend(env: Env = process.env): {
  backend: ReviewBackend;
  label: string;
} {
  if (env.REVIEW_BACKEND === 'file') {
    const root = env.REVIEW_DIR ?? path.join(process.cwd(), '.data', 'review');
    return { backend: new FileBackend(root), label: 'lokalny katalog ' + root };
  }
  const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'WORKSPACE_ID'].filter(
    (k) => !env[k],
  );
  if (missing.length)
    throw new ReviewError(
      'Uzupełnij .env: ' +
        missing.join(', ') +
        ' (te same wartości na obu komputerach). Tryb jednego komputera: REVIEW_BACKEND=file',
    );
  const db = client(env);
  return { backend: new SupabaseBackend(db, env.WORKSPACE_ID!), label: 'Supabase (wspólny)' };
}

/** Checks a computer's Supabase setup and creates the workspace row if needed. Prints no secrets. */
export async function setupSupabase(env: Env = process.env) {
  const lines: string[] = [];
  const missing = [
    'SUPABASE_URL',
    'SUPABASE_SERVICE_ROLE_KEY',
    'WORKSPACE_ID',
    'REVIEW_AGENT',
  ].filter((k) => !env[k]);
  if (missing.includes('WORKSPACE_ID'))
    lines.push(
      `BRAK WORKSPACE_ID — dopisz do .env na OBU komputerach tę samą wartość, np. WORKSPACE_ID=${randomUUID()}`,
    );
  if (missing.includes('REVIEW_AGENT'))
    lines.push('BRAK REVIEW_AGENT — wpisz codex na jednym komputerze i claude na drugim');
  for (const k of missing.filter((k) => k.startsWith('SUPABASE')))
    lines.push(
      k === 'SUPABASE_URL'
        ? 'BRAK SUPABASE_URL — Supabase: Connect lub Project Settings → Data API → Project URL'
        : 'BRAK SUPABASE_SERVICE_ROLE_KEY — Supabase: Project Settings → API Keys → Secret key (sb_secret_…)',
    );
  if (env.REVIEW_AGENT && !['codex', 'claude'].includes(env.REVIEW_AGENT))
    lines.push('REVIEW_AGENT musi mieć wartość codex albo claude');
  if (env.WORKSPACE_ID && !/^[0-9a-f-]{36}$/i.test(env.WORKSPACE_ID))
    lines.push('WORKSPACE_ID musi być identyfikatorem UUID');
  // REVIEW_AGENT is only needed by agent commands; the database can be prepared without it.
  if (missing.some((k) => k !== 'REVIEW_AGENT') || lines.some((l) => !l.includes('REVIEW_AGENT')))
    return { ok: false, lines };
  const db = client(env);
  const table = await db.from('agent_offers').select('offer_id', { head: true, count: 'exact' });
  if (table.error)
    return {
      ok: false,
      lines: [
        table.error.code === 'PGRST205' || table.error.code === '42P01'
          ? 'Brak tabel — zastosuj migracje z supabase/migrations (npx supabase db push lub SQL Editor)'
          : 'Nie można połączyć się z Supabase (' +
            (table.error.code || table.error.message) +
            ') — sprawdź SUPABASE_URL i klucz service_role',
      ],
    };
  const { error: ws } = await db
    .from('workspaces')
    .upsert(
      { id: env.WORKSPACE_ID, name: 'JobPilot' },
      { onConflict: 'id', ignoreDuplicates: true },
    );
  if (ws)
    return {
      ok: false,
      lines: [...lines, 'Nie można utworzyć workspace (' + (ws.code || ws.message) + ')'],
    };
  const bucket = await db.storage.getBucket('private-cvs');
  if (bucket.error || bucket.data?.public !== false)
    return {
      ok: false,
      lines: [...lines, 'Brak prywatnego bucketu private-cvs — zastosuj migracje'],
    };
  return {
    ok: !lines.length,
    lines: [
      'OK: Supabase połączony, workspace gotowy, prywatny bucket CV.',
      `Oferty w przeglądzie: ${table.count ?? 0}.`,
      ...(lines.length ? lines : [`Agent na tym komputerze: ${env.REVIEW_AGENT}.`]),
    ],
  };
}

/**
 * Shared workspace for a new computer: the single existing one, or a new ID on the first
 * computer (setupSupabase then creates the row). Several workspaces need a human decision.
 */
export async function discoverWorkspace(env: Env = process.env) {
  const { data, error } = await client(env).from('workspaces').select('id').limit(3);
  if (error)
    throw new ReviewError(
      'Nie można odczytać workspace (' +
        (error.code || error.message) +
        ') — sprawdź klucze Supabase, migracje i proxy',
    );
  if (data.length > 1)
    throw new ReviewError(
      'W Supabase jest kilka workspace — wpisz właściwy WORKSPACE_ID do .env (ten sam co na drugim komputerze)',
    );
  return data.length
    ? { id: data[0].id as string, created: false }
    : { id: randomUUID(), created: true };
}
