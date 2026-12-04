begin;
-- Server-side filters used by the worker instead of whole-table reads.
create index if not exists jobs_content_hash on public.jobs(workspace_id,(data->>'contentHash'));
create index if not exists jobs_location on public.jobs(workspace_id,(data->>'location'));
create index if not exists jobs_source on public.jobs(workspace_id,(data->>'source'));
create index if not exists sources_name on public.job_sources(workspace_id,(data->>'name'));
commit;
