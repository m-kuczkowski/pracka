begin;
-- Privileged implementations live outside the exposed public API schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;
revoke all on function public.is_member(uuid), public.is_admin(uuid) from public, anon;
grant execute on function public.is_member(uuid), public.is_admin(uuid) to authenticated, service_role;
alter function public.is_member(uuid) set schema private;
alter function public.is_admin(uuid) set schema private;
-- Existing RLS expressions track the function OIDs and now reference private helpers.
alter function public.create_run(uuid,jsonb) set schema private;
alter function public.claim_task(uuid) set schema private;
alter function public.finish_task(uuid,uuid,text,jsonb) set schema private;
alter function private.create_run(uuid,jsonb) set search_path = public, private;
alter function private.claim_task(uuid) set search_path = public, private;
alter function private.finish_task(uuid,uuid,text,jsonb) set search_path = public, private;
create function public.create_run(ws uuid,payload jsonb) returns jsonb
language sql security invoker set search_path = '' as $$select private.create_run(ws,payload)$$;
create function public.claim_task(ws uuid) returns jsonb
language sql security invoker set search_path = '' as $$select private.claim_task(ws)$$;
create function public.finish_task(ws uuid,task_id uuid,lease_token text,payload jsonb) returns boolean
language sql security invoker set search_path = '' as $$select private.finish_task(ws,task_id,lease_token,payload)$$;
revoke all on function public.create_run(uuid,jsonb),public.claim_task(uuid),public.finish_task(uuid,uuid,text,jsonb) from public,anon;
grant execute on function public.create_run(uuid,jsonb),public.claim_task(uuid),public.finish_task(uuid,uuid,text,jsonb) to authenticated,service_role;
-- Service-only budget functions still need the helper after its move.
alter function public.reserve_budget(uuid,uuid,text,bigint,numeric,bigint,numeric) set search_path = public, private;
alter function public.settle_budget(uuid,uuid,jsonb) set search_path = public, private;

create index workspace_members_user on public.workspace_members(user_id);
create index cv_versions_job on public.cv_versions(workspace_id,job_id);
create index daily_reports_run on public.daily_reports(workspace_id,run_id);
create index applications_cv on public.job_applications(workspace_id,cv_id);
create index applications_job on public.job_applications(workspace_id,job_id);
create index evaluations_job on public.job_evaluation_passes(workspace_id,job_id);
create index feedback_job on public.job_feedback(workspace_id,job_id);
create index revisions_job on public.job_revisions(workspace_id,job_id);
create index tasks_run on public.processing_tasks(workspace_id,run_id);
create index observations_job on public.raw_job_observations(workspace_id,job_id);

-- Member SELECT already covers admins; avoid an overlapping FOR ALL policy.
do $$declare t text;begin
  foreach t in array array['job_sources','workspace_settings','search_runs','processing_tasks'] loop
    execute format('drop policy admin_write on public.%I',t);
    execute format('create policy admin_insert on public.%I for insert to authenticated with check(private.is_admin(workspace_id))',t);
    execute format('create policy admin_update on public.%I for update to authenticated using(private.is_admin(workspace_id)) with check(private.is_admin(workspace_id))',t);
    execute format('create policy admin_delete on public.%I for delete to authenticated using(private.is_admin(workspace_id))',t);
  end loop;
end$$;
notify pgrst, 'reload schema';
commit;
