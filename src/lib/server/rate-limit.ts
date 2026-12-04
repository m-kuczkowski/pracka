import 'server-only';
import { demoMode } from './config';
import { serviceClient, AccessError } from './auth';
import { localTransaction } from './repository';
import { hash } from '../discovery/normalize';
const counters = new Map<string, { start: number; count: number }>();
export async function rateLimit(key: string, limit = 30) {
  if (demoMode()) {
    await localTransaction(() => {
      const now = Date.now();
      const prior = counters.get(key);
      const c = prior && now - prior.start < 60000 ? prior : { start: now, count: 0 };
      c.count++;
      counters.set(key, c);
      if (c.count > limit) throw new AccessError('Zbyt wiele żądań; spróbuj za minutę', 429);
    });
    return;
  }
  const { data, error } = await serviceClient().rpc('rate_limit', {
    rate_key: hash(key),
    max_hits: limit,
  });
  if (error || !data) throw new AccessError('Zbyt wiele żądań lub limiter niedostępny', 429);
}
