import type { Source } from '../domain';
import { canonicalUrl } from './normalize';
/** A URL hint is a discovery candidate. Only a successful public API probe verifies a board. */
export function boardHint(raw: string): { provider: Source['provider']; board: string | null } {
  const url = new URL(canonicalUrl(raw)),
    parts = url.pathname.split('/').filter(Boolean);
  const provider: Source['provider'] =
    /^boards(?:\.eu)?\.greenhouse\.io$|^job-boards(?:\.eu)?\.greenhouse\.io$/.test(url.hostname)
      ? 'greenhouse'
      : url.hostname === 'jobs.lever.co'
        ? 'lever'
        : url.hostname === 'jobs.ashbyhq.com'
          ? 'ashby'
          : ['jobs.smartrecruiters.com', 'careers.smartrecruiters.com'].includes(url.hostname)
            ? 'smartrecruiters'
            : 'unsupported';
  const board = parts[0] ?? null;
  return {
    provider,
    board:
      provider !== 'unsupported' && board && /^[a-zA-Z0-9_-]{1,100}$/.test(board) ? board : null,
  };
}
export function coverageQueries() {
  return [
    'site:boards.greenhouse.io Switzerland Zürich jobs',
    'site:jobs.lever.co Switzerland Zürich careers',
    'site:jobs.ashbyhq.com Switzerland Zürich jobs',
    'site:careers.smartrecruiters.com Switzerland Zürich careers',
  ];
}
