-- Read-only checks. Every returned "ok" should be true before launch.
-- Run as the project owner in the Supabase SQL Editor after 001_jobpilot.sql.
with expected(name) as (
  values ('workspaces'), ('workspace_members'), ('candidate_profiles'), ('candidate_facts'),
    ('cv_versions'), ('job_sources'), ('source_discoveries'), ('search_queries'),
    ('raw_job_observations'), ('jobs'), ('job_revisions'), ('job_evaluation_passes'),
    ('job_applications'), ('search_runs'), ('processing_tasks'), ('source_health'),
    ('usage_events'), ('token_budget_ledger'), ('budget_reservations'), ('daily_reports'),
    ('workspace_settings'), ('audit_events'), ('job_feedback'), ('rate_limits'), ('operation_locks')
)
select expected.name, coalesce(c.relrowsecurity, false) as ok
from expected left join pg_class c on c.relname = expected.name
  and c.relnamespace = 'public'::regnamespace order by expected.name;

select id, (not public and file_size_limit = 3145728
  and allowed_mime_types @> array['application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document']) as ok
from storage.buckets where id = 'private-cvs';

select workspace_id, (count(*) filter (where approved) between 1 and 2
  and count(*) filter (where approved and role = 'admin') = 1
  and count(*) filter (where approved and role = 'member') = count(*) filter (where approved) - 1) as ok
from public.workspace_members group by workspace_id;

with functions(signature) as (values
  ('public.reserve_budget(uuid,uuid,text,bigint,numeric,bigint,numeric)'),
  ('public.settle_budget(uuid,uuid,jsonb)'), ('public.rate_limit(text,integer)'),
  ('public.acquire_operation(uuid,text,text)'), ('public.release_operation(uuid,text,text)'),
  ('public.increment_run(uuid,uuid,integer,integer)')
)
select signature, (to_regprocedure(signature) is not null
  and has_function_privilege('service_role', to_regprocedure(signature), 'EXECUTE')
  and not has_function_privilege('authenticated', to_regprocedure(signature), 'EXECUTE')
  and not has_function_privilege('anon', to_regprocedure(signature), 'EXECUTE')) as ok
from functions;

-- Review all policies, including policies added outside this application.
-- No anonymous/public workspace access or Storage UPDATE policy is expected.
select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public'
  or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

select event_object_table, trigger_name, action_timing, event_manipulation
from information_schema.triggers where trigger_schema = 'public'
  and event_object_table in ('workspace_members', 'cv_versions')
order by event_object_table, trigger_name;
