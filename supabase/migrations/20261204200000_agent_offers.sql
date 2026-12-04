begin;
-- Shared CV review and offer reservations for agents on several computers (replaces Apps Script).
create table public.agent_offers(
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  offer_id text not null check (offer_id ~ '^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$'),
  rev integer not null check (rev > 0),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (workspace_id, offer_id)
);
alter table public.agent_offers enable row level security;
create policy member_read on public.agent_offers for select to authenticated
  using (private.is_member(workspace_id));
revoke all on public.agent_offers from public, anon, authenticated;
grant select on public.agent_offers to authenticated;
-- Writes come only from the agents' CLI and the local review page (service role).
grant all on public.agent_offers to service_role;
notify pgrst, 'reload schema';
commit;
