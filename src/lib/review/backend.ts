import path from 'node:path';
import { FileBackend, type ReviewBackend } from './store';

type Env = Record<string, string | undefined>;

/** Reviews, decisions, the answer bank and portal notes live only on this computer. */
export function reviewRoot(env: Env = process.env, cwd = process.cwd()) {
  return env.REVIEW_DIR || path.join(cwd, '.data', 'review');
}

export function reviewBackend(
  env: Env = process.env,
  cwd = process.cwd(),
): { backend: ReviewBackend; label: string } {
  const root = reviewRoot(env, cwd);
  return { backend: new FileBackend(root), label: 'lokalny katalog ' + root };
}
