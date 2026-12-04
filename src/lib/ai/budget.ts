import 'server-only';
import { Repository, localTransaction, row } from '../server/repository';
import type { Settings, Reservation, Budget, Usage } from '../domain';
export function utcDay(now = new Date()) {
  return now.toISOString().slice(0, 10);
}
export function maxTokenEstimate(payload: string, maxOutput: number) {
  return Buffer.byteLength(payload, 'utf8') + maxOutput + 2048;
}
export function freeConfirmed() {
  return (
    process.env.OPENAI_KEY_MODE !== 'shared' &&
    process.env.PUBLIC_SHARING_CONFIRMED === 'true' &&
    process.env.FREE_ENROLLMENT_CONFIRMED === 'true' &&
    process.env.FREE_USAGE_TEST_CONFIRMED === 'true'
  );
}
export async function reserve(
  repo: Repository,
  group: string,
  tokens: number,
  cost: number,
  dailyLimit: number,
  monthlyLimit: number,
): Promise<Reservation> {
  const day = utcDay(),
    reservationId = row(repo.workspaceId).id;
  if (repo.client) {
    const { data, error } = await repo.client.rpc('reserve_budget', {
      ws: repo.workspaceId,
      reservation_id: reservationId,
      budget_group: group,
      requested_tokens: tokens,
      requested_cost: cost,
      daily_limit: dailyLimit,
      monthly_limit: monthlyLimit,
    });
    if (error || !data) throw new Error('Limit budżetu lub brak uprawnień');
    return data;
  }
  return localTransaction((s) => {
    let budget = s.token_budget_ledger.find(
      (b) => b.workspace_id === repo.workspaceId && b.day === day && b.group === group,
    );
    if (!budget) {
      budget = {
        ...row(repo.workspaceId),
        day,
        group,
        used: 0,
        reserved: 0,
        paidReserved: 0,
        paidUsed: 0,
      };
      s.token_budget_ledger.push(budget);
    }
    const daily = s.token_budget_ledger
      .filter((b) => b.day === day && b.group === group)
      .reduce((sum, b) => sum + b.used + b.reserved, 0);
    const monthly = s.token_budget_ledger
      .filter(
        (b) =>
          b.workspace_id === repo.workspaceId &&
          b.day.startsWith(day.slice(0, 7)) &&
          (b.group === group ||
            (['GROUP_A', 'GROUP_B'].includes(group) && ['GROUP_A', 'GROUP_B'].includes(b.group))),
      )
      .reduce((sum, b) => sum + b.paidUsed + b.paidReserved, 0);
    if (daily + tokens > dailyLimit || monthly + cost > monthlyLimit + 1e-9)
      throw new Error('Limit budżetu wyczerpany');
    budget.reserved += tokens;
    budget.paidReserved += cost;
    const reservation: Reservation = {
      ...row(repo.workspaceId),
      id: reservationId,
      budgetId: budget.id,
      tokens,
      cost,
      status: 'RESERVED',
    };
    s.budget_reservations.push(reservation);
    return reservation;
  });
}
export async function settle(repo: Repository, reservation: Reservation, usage: Usage) {
  if (repo.client) {
    const { error } = await repo.client.rpc('settle_budget', {
      ws: repo.workspaceId,
      reservation_id: reservation.id,
      usage_payload: usage,
    });
    if (error) throw new Error('Błąd rozliczenia budżetu');
    return;
  }
  await localTransaction((s) => {
    const r = s.budget_reservations.find(
      (x) => x.id === reservation.id && x.workspace_id === repo.workspaceId,
    );
    if (!r || r.status === 'SETTLED') return;
    const b = s.token_budget_ledger.find((x) => x.id === r.budgetId) as Budget;
    b.reserved -= r.tokens;
    b.paidReserved -= r.cost;
    b.used += usage.total;
    b.paidUsed += usage.estimatedCost;
    r.status = 'SETTLED';
    s.usage_events.push(usage);
  });
}
export const modelPrices: Record<string, { input: number; output: number }> = {
  'gpt-5.4': { input: 2.5, output: 15 },
  'gpt-5.4-mini': { input: 0.75, output: 4.5 },
  'gpt-5.6-luna': { input: 0.2, output: 1.2 },
};
export function limits(settings: Settings, project: 'PUBLIC' | 'PRIVATE', pass: 1 | 2) {
  return {
    daily:
      project === 'PRIVATE'
        ? 100000
        : pass === 1
          ? Math.min(settings.groupB, Math.max(0, settings.allowanceB - 500000))
          : Math.min(settings.groupA, Math.max(0, settings.allowanceA - 50000)),
    monthly: project === 'PRIVATE' ? settings.monthlyPrivateUSD : settings.monthlyPublicUSD,
  };
}
