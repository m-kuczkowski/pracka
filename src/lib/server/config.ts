import 'server-only';
import { z } from 'zod';
export function demoMode() {
  return (
    process.env.DEMO_MODE === 'true' &&
    !process.env.VERCEL &&
    (!process.env.APP_BASE_URL ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(process.env.APP_BASE_URL))
  );
}
export function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error('Brak konfiguracji: ' + name);
  return value;
}
export function allowlist() {
  const ids = (process.env.WORKSPACE_ALLOWED_USER_IDS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    ids.length < 1 ||
    ids.length > 2 ||
    new Set(ids).size !== ids.length ||
    ids.some((x) => !z.uuid().safeParse(x).success)
  )
    throw new Error('Skonfiguruj jeden lub dwa różne UUID w WORKSPACE_ALLOWED_USER_IDS');
  return ids;
}
