-- Run this once in Supabase → SQL Editor if schema.sql was run before these lines were added.
grant usage on schema public to authenticated, service_role;
revoke all on public.user_data, public.call_recordings, public.reports from anon;
grant select, insert, update, delete on public.user_data to authenticated;
grant insert on public.call_recordings to authenticated;
grant insert on public.reports to authenticated;
grant all on public.user_data, public.call_recordings, public.reports to service_role;
