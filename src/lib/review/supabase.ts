import type { SupabaseClient } from '@supabase/supabase-js';
import type { ReviewBackend, ReviewItem } from './store';

const BUCKET = 'private-cvs';
// Network failures carry no code; show the cause (it never contains keys).
const reason = (e: { code?: string; message?: string }) =>
  (e.code === '23503' ? 'brak workspace w bazie — uruchom npm run review -- setup' : e.code) ||
  (e.message ?? '').replace(/https?:\/\/\S+/g, '[URL]') ||
  'brak połączenia';
const PAGE = 1000;
const mime = (file: string) =>
  file.endsWith('.pdf')
    ? 'application/pdf'
    : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Shared backend for agents on several computers; conditional updates on `rev` keep changes atomic. */
export class SupabaseBackend implements ReviewBackend {
  constructor(
    private db: SupabaseClient,
    private workspaceId: string,
  ) {}
  private key(offerId: string, file: string) {
    return `${this.workspaceId}/agent-review/${offerId}/${file}`;
  }
  private static item(row: { data: ReviewItem; rev: number }): ReviewItem {
    return { ...row.data, rev: row.rev };
  }
  async list() {
    const out: ReviewItem[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.db
        .from('agent_offers')
        .select('data,rev')
        .eq('workspace_id', this.workspaceId)
        .order('offer_id')
        .range(from, from + PAGE - 1);
      if (error) throw new Error('Błąd bazy: ' + reason(error));
      out.push(...(data ?? []).map(SupabaseBackend.item));
      if ((data ?? []).length < PAGE) return out;
    }
  }
  async get(offerId: string) {
    const { data, error } = await this.db
      .from('agent_offers')
      .select('data,rev')
      .eq('workspace_id', this.workspaceId)
      .eq('offer_id', offerId)
      .maybeSingle();
    if (error) throw new Error('Błąd bazy: ' + reason(error));
    return data ? SupabaseBackend.item(data) : null;
  }
  async put(item: ReviewItem, expectedRev: number | null) {
    const { rev, ...data } = item;
    if (expectedRev === null) {
      const { error } = await this.db
        .from('agent_offers')
        .insert({ workspace_id: this.workspaceId, offer_id: item.offerId, rev, data });
      if (error?.code === '23505') return false;
      if (error) throw new Error('Błąd zapisu: ' + reason(error));
      return true;
    }
    const { data: rows, error } = await this.db
      .from('agent_offers')
      .update({ rev, data, updated_at: new Date().toISOString() })
      .eq('workspace_id', this.workspaceId)
      .eq('offer_id', item.offerId)
      .eq('rev', expectedRev)
      .select('offer_id');
    if (error) throw new Error('Błąd zapisu: ' + reason(error));
    return (rows ?? []).length === 1;
  }
  async putFile(offerId: string, file: string, bytes: Buffer) {
    const { error } = await this.db.storage
      .from(BUCKET)
      .upload(this.key(offerId, file), bytes, { contentType: mime(file), upsert: true });
    if (error) throw new Error('Nie można zapisać CV w Storage');
  }
  async remove(offerId: string) {
    const item = await this.get(offerId);
    if (item?.versions.length)
      await this.db.storage
        .from(BUCKET)
        .remove(item.versions.map((v) => this.key(offerId, v.file)));
    const { error } = await this.db
      .from('agent_offers')
      .delete()
      .eq('workspace_id', this.workspaceId)
      .eq('offer_id', offerId);
    if (error) throw new Error('Błąd usuwania: ' + reason(error));
  }
  async getFile(offerId: string, file: string) {
    const { data, error } = await this.db.storage.from(BUCKET).download(this.key(offerId, file));
    return error || !data ? null : Buffer.from(await data.arrayBuffer());
  }
}
