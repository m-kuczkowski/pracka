import 'server-only';
import { randomUUID, createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Tables, Row, Task } from '../domain';
import { demoMode } from './config';
export type State = { [K in keyof Tables]: Tables[K][] };
export const tableNames = [
  'jobs',
  'cv_versions',
  'candidate_facts',
  'job_applications',
  'job_sources',
  'source_discoveries',
  'search_runs',
  'processing_tasks',
  'daily_reports',
  'usage_events',
  'token_budget_ledger',
  'budget_reservations',
  'job_feedback',
  'audit_events',
  'job_revisions',
  'raw_job_observations',
  'job_evaluation_passes',
  'workspace_settings',
] as const;
export function emptyState(): State {
  return Object.fromEntries(tableNames.map((x) => [x, []])) as unknown as State;
}
const root = path.join(process.cwd(), '.data');
const dbPath = path.join(root, 'demo.json');
// Supabase caps responses at `max_rows` (1000 by default); larger reads are paged.
const PAGE_SIZE = 1000;
// Large IN lists are split to keep PostgREST query strings short.
const IN_CHUNK = 50;
const columns = 'id,workspace_id,created_at,updated_at,data';
const rowColumns = new Set(['id', 'workspace_id', 'created_at', 'updated_at']);
const generatedColumns: Partial<Record<keyof Tables, Record<string, string>>> = {
  job_applications: { jobId: 'job_id', cvId: 'cv_id' },
  job_feedback: { jobId: 'job_id' },
  job_revisions: { jobId: 'job_id' },
  job_evaluation_passes: { jobId: 'job_id' },
  raw_job_observations: { jobId: 'job_id' },
  cv_versions: { jobId: 'job_id' },
  processing_tasks: { runId: 'run_id' },
  daily_reports: { runId: 'run_id' },
};
type Scalar = string | number | boolean;
export type Where = Record<string, Scalar | readonly string[] | { gte: string }>;
function column(table: keyof Tables, field: string) {
  if (rowColumns.has(field)) return field;
  return generatedColumns[table]?.[field] ?? `data->>${field}`;
}
function matches(value: object, where: Where) {
  return Object.entries(where).every(([field, condition]) => {
    const raw = (value as Record<string, unknown>)[field];
    const actual = raw === null || raw === undefined ? null : String(raw);
    if (actual === null) return false;
    if (Array.isArray(condition)) return condition.includes(actual);
    if (typeof condition === 'object') return actual >= (condition as { gte: string }).gte;
    return actual === String(condition);
  });
}
type DbRow = {
  id: string;
  workspace_id: string;
  created_at: string;
  updated_at: string;
  data: object;
};
function fromDb<T>(r: DbRow): T {
  return {
    ...r.data,
    id: r.id,
    workspace_id: r.workspace_id,
    created_at: r.created_at,
    updated_at: r.updated_at,
  } as T;
}
async function readState(): Promise<State> {
  // Writers replace the file with an atomic rename, so lock-free reads see a committed state.
  const text = await fs.readFile(dbPath, 'utf8').catch(() => null);
  return text ? ({ ...emptyState(), ...JSON.parse(text) } as State) : emptyState();
}
export async function localTransaction<T>(fn: (state: State) => T | Promise<T>): Promise<T> {
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  const lock = path.join(root, 'lock');
  let acquired = false;
  for (let n = 0; n < 200; n++) {
    try {
      await fs.mkdir(lock);
      acquired = true;
      break;
    } catch {
      const stat = await fs.stat(lock).catch(() => null);
      if (stat && Date.now() - stat.mtimeMs > 120000)
        await fs.rm(lock, { recursive: true, force: true });
      await new Promise((r) => setTimeout(r, 25));
    }
  }
  if (!acquired) throw new Error('Magazyn DEMO jest zajęty');
  try {
    const state = await readState();
    const result = await fn(state);
    const tmp = dbPath + '.' + randomUUID();
    await fs.writeFile(tmp, JSON.stringify(state), { mode: 0o600 });
    await fs.rename(tmp, dbPath);
    return result;
  } finally {
    await fs.rm(lock, { recursive: true, force: true });
  }
}
export function row(workspaceId: string): Row {
  const now = new Date().toISOString();
  return { id: randomUUID(), workspace_id: workspaceId, created_at: now, updated_at: now };
}
export class Repository {
  constructor(
    public workspaceId: string,
    private db: SupabaseClient | null,
  ) {
    if (!db && !demoMode()) throw new Error('Magazyn lokalny wyłączony poza DEMO');
  }
  async list<K extends keyof Tables>(table: K): Promise<Tables[K][]> {
    return this.find(table, {});
  }
  /** Rows matching all conditions; filtering runs in SQL (JSONB fields or generated columns). */
  async find<K extends keyof Tables>(table: K, where: Where): Promise<Tables[K][]> {
    if (!this.db) {
      const state = await readState();
      return state[table].filter((r) => r.workspace_id === this.workspaceId && matches(r, where));
    }
    const lists = Object.entries(where).filter(([, c]) => Array.isArray(c));
    if (lists.length === 1 && (lists[0][1] as readonly string[]).length > IN_CHUNK) {
      const [field, values] = lists[0] as [string, readonly string[]];
      const seen = new Map<string, Tables[K]>();
      for (let i = 0; i < values.length; i += IN_CHUNK)
        for (const r of await this.find(table, {
          ...where,
          [field]: values.slice(i, i + IN_CHUNK),
        }))
          seen.set(r.id, r);
      return [...seen.values()];
    }
    if (lists.some(([, c]) => !(c as readonly string[]).length)) return [];
    const out: Tables[K][] = [];
    for (let from = 0; ; from += PAGE_SIZE) {
      let query = this.db.from(table).select(columns).eq('workspace_id', this.workspaceId);
      for (const [field, condition] of Object.entries(where)) {
        const col = column(table, field);
        if (Array.isArray(condition)) query = query.in(col, condition as string[]);
        else if (typeof condition === 'object')
          query = query.gte(col, (condition as { gte: string }).gte);
        else query = query.eq(col, String(condition));
      }
      const { data, error } = await query.order('id').range(from, from + PAGE_SIZE - 1);
      if (error) throw new Error('Błąd bazy: ' + error.code);
      const rows = (data ?? []) as DbRow[];
      out.push(...rows.map((r) => fromDb<Tables[K]>(r)));
      if (rows.length < PAGE_SIZE) return out;
    }
  }
  async count<K extends keyof Tables>(table: K, where: Where): Promise<number> {
    if (!this.db) return (await this.find(table, where)).length;
    let query = this.db
      .from(table)
      .select('id', { count: 'exact', head: true })
      .eq('workspace_id', this.workspaceId);
    for (const [field, condition] of Object.entries(where)) {
      const col = column(table, field);
      if (Array.isArray(condition)) query = query.in(col, condition as string[]);
      else if (typeof condition === 'object')
        query = query.gte(col, (condition as { gte: string }).gte);
      else query = query.eq(col, String(condition));
    }
    const { count, error } = await query;
    if (error) throw new Error('Błąd bazy: ' + error.code);
    return count ?? 0;
  }
  async get<K extends keyof Tables>(table: K, id: string): Promise<Tables[K] | null> {
    if (!this.db)
      return (
        (await readState())[table].find(
          (r) => r.id === id && r.workspace_id === this.workspaceId,
        ) ?? null
      );
    const { data, error } = await this.db
      .from(table)
      .select(columns)
      .eq('workspace_id', this.workspaceId)
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error('Błąd bazy: ' + error.code);
    return data ? fromDb<Tables[K]>(data as DbRow) : null;
  }
  async save<K extends keyof Tables>(table: K, value: Tables[K]): Promise<Tables[K]> {
    if (value.workspace_id !== this.workspaceId) throw new Error('Niezgodność workspace');
    value = { ...value, updated_at: new Date().toISOString() };
    if (!this.db)
      return localTransaction((s) => {
        const list = s[table] as Tables[K][];
        const i = list.findIndex((r) => r.id === value.id);
        if (i >= 0) list[i] = value;
        else list.push(value);
        return value;
      });
    const { id, workspace_id, created_at, updated_at, ...data } = value;
    const { error } = await this.db
      .from(table)
      .upsert({ id, workspace_id, created_at, updated_at, data });
    if (error) throw new Error('Błąd zapisu: ' + error.code);
    return value;
  }
  async remove<K extends keyof Tables>(table: K, id: string) {
    if (!this.db)
      return localTransaction((s) => {
        const list = s[table] as Tables[K][];
        const i = list.findIndex((r) => r.id === id && r.workspace_id === this.workspaceId);
        if (i >= 0) list.splice(i, 1);
      });
    const { error } = await this.db
      .from(table)
      .delete()
      .eq('workspace_id', this.workspaceId)
      .eq('id', id);
    if (error) throw new Error('Błąd usuwania: ' + error.code);
  }
  async insertIfAbsent<K extends keyof Tables>(table: K, value: Tables[K]) {
    if (value.workspace_id !== this.workspaceId) throw new Error('Niezgodność workspace');
    if (!this.db)
      return localTransaction((s) => {
        const list = s[table] as Tables[K][];
        if (!list.some((r) => r.id === value.id)) list.push(value);
      });
    const { id, workspace_id, created_at, updated_at, ...data } = value;
    const { error } = await this.db
      .from(table)
      .upsert(
        { id, workspace_id, created_at, updated_at, data },
        { onConflict: 'id', ignoreDuplicates: true },
      );
    if (error) throw new Error('Błąd zapisu atomowego: ' + error.code);
  }
  async incrementRun(id: string, discovered: number, duplicates: number) {
    if (!this.db)
      return localTransaction((s) => {
        const run = s.search_runs.find((r) => r.id === id && r.workspace_id === this.workspaceId);
        if (run) {
          run.discovered += discovered;
          run.duplicates += duplicates;
        }
      });
    const { error } = await this.db.rpc('increment_run', {
      ws: this.workspaceId,
      run_id: id,
      new_jobs: discovered,
      duplicate_jobs: duplicates,
    });
    if (error) throw new Error('Błąd aktualizacji licznika');
  }
  async exclusive<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const operationKey = createHash('sha256')
        .update(this.workspaceId + ':' + key)
        .digest('hex'),
      token = randomUUID();
    const lock = path.join(root, 'operations', operationKey);
    if (this.db) {
      const { data, error } = await this.db.rpc('acquire_operation', {
        ws: this.workspaceId,
        operation_key: operationKey,
        lease_token: token,
      });
      if (error || !data) throw new Error('Ta operacja jest już przetwarzana; odśwież za chwilę');
    } else {
      await fs.mkdir(path.dirname(lock), { recursive: true, mode: 0o700 });
      try {
        await fs.mkdir(lock);
      } catch {
        const stat = await fs.stat(lock).catch(() => null);
        if (!stat || Date.now() - stat.mtimeMs < 600000)
          throw new Error('Ta operacja jest już przetwarzana; odśwież za chwilę');
        await fs.rm(lock, { recursive: true, force: true });
        await fs.mkdir(lock);
      }
    }
    try {
      return await fn();
    } finally {
      if (this.db) {
        await this.db.rpc('release_operation', {
          ws: this.workspaceId,
          operation_key: operationKey,
          lease_token: token,
        });
      } else await fs.rm(lock, { recursive: true, force: true });
    }
  }
  async claimTask(): Promise<Task | null> {
    const now = new Date().toISOString();
    if (!this.db)
      return localTransaction((s) => {
        for (const t of s.processing_tasks) {
          if (
            t.workspace_id === this.workspaceId &&
            t.status === 'RUNNING' &&
            (t.leaseUntil ?? '') < now &&
            t.attempts >= 3
          ) {
            t.status = 'FAILED';
            t.error = 'Wyczerpano próby po utracie procesu';
          }
        }
        const task = [...s.processing_tasks]
          .sort((a, b) => Number(a.kind === 'REPORT') - Number(b.kind === 'REPORT'))
          .find(
            (t) =>
              t.workspace_id === this.workspaceId &&
              ((t.status === 'PENDING' && t.availableAt <= now) ||
                (t.status === 'RUNNING' && (t.leaseUntil ?? '') < now)) &&
              t.attempts < 3,
          );
        if (!task) return null;
        Object.assign(task, {
          status: 'RUNNING',
          attempts: task.attempts + 1,
          leaseUntil: new Date(Date.now() + 180000).toISOString(),
          leaseToken: randomUUID(),
        });
        return structuredClone(task);
      });
    const { data, error } = await this.db.rpc('claim_task', { ws: this.workspaceId });
    if (error) throw new Error('Nie można pobrać zadania');
    return data
      ? {
          ...data.data,
          id: data.id,
          workspace_id: data.workspace_id,
          created_at: data.created_at,
          updated_at: data.updated_at,
        }
      : null;
  }
  async finishTask(task: Task) {
    if (!this.db)
      return localTransaction((s) => {
        const i = s.processing_tasks.findIndex(
          (t) =>
            t.id === task.id &&
            t.workspace_id === this.workspaceId &&
            t.leaseToken === task.leaseToken,
        );
        if (i >= 0) s.processing_tasks[i] = task;
      });
    const { data, error } = await this.db.rpc('finish_task', {
      ws: this.workspaceId,
      task_id: task.id,
      lease_token: task.leaseToken,
      payload: task,
    });
    if (error || !data) throw new Error('Utracono blokadę zadania');
  }
  get client() {
    return this.db;
  }
}
