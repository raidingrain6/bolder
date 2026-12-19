-- Bolder database schema. Paste this whole file into Supabase → SQL Editor → Run, once.
-- It is safe to run again: everything is "if not exists" or replaced.
--
-- Privacy model
--   user_data        each person's app data (journal, progress, tree…). Row-level security: a user
--                    can read and change only their own row.
--   call_recordings  one row per uploaded call recording. Users can add rows for themselves but can
--                    never read them, not even their own. Only the server (secret key) can.
--   reports          call reports. Users can file one; they can't read any.
--   storage bucket   call-recordings is private. Users can upload into their own folder only and can't
--                    list, download, overwrite or delete anything. Files are removed after 7 days by the
--                    /api/cleanup job unless the call was reported.

-- ---------------------------------------------------------------------------------------------------
-- App data
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.user_data (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.user_data enable row level security;

drop policy if exists "read own data" on public.user_data;
drop policy if exists "add own data" on public.user_data;
drop policy if exists "change own data" on public.user_data;
drop policy if exists "delete own data" on public.user_data;
create policy "read own data"   on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "add own data"    on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "change own data" on public.user_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own data" on public.user_data for delete to authenticated using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------------------------------
-- Call recordings (metadata; the audio lives in the storage bucket)
-- user_id is kept as "set null" on account deletion so a reported call's evidence survives.
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.call_recordings (
  id         uuid primary key default gen_random_uuid(),
  call_id    text not null check (char_length(call_id) between 8 and 64),
  user_id    uuid references auth.users (id) on delete set null default auth.uid(),
  path       text not null unique,
  topic      text check (char_length(topic) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists call_recordings_call_id on public.call_recordings (call_id);
create index if not exists call_recordings_created_at on public.call_recordings (created_at);
alter table public.call_recordings enable row level security;

drop policy if exists "add own recording" on public.call_recordings;
create policy "add own recording" on public.call_recordings for insert to authenticated
  with check ((select auth.uid()) = user_id and path like (select auth.uid())::text || '/%');
-- No select, update or delete policies: nobody but the server can read or remove these rows.

-- ---------------------------------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------------------------------
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  call_id     text not null check (char_length(call_id) between 8 and 64),
  reporter_id uuid references auth.users (id) on delete set null default auth.uid(),
  partner_nickname text check (char_length(partner_nickname) <= 40),
  topic       text check (char_length(topic) <= 40),
  reasons     text[] not null default '{}' check (cardinality(reasons) <= 10),
  details     text check (char_length(details) <= 2000),
  status      text not null default 'open' check (status in ('open', 'reviewed', 'actioned')),
  created_at  timestamptz not null default now()
);
create index if not exists reports_call_id on public.reports (call_id);
alter table public.reports enable row level security;

drop policy if exists "file a report" on public.reports;
create policy "file a report" on public.reports for insert to authenticated
  with check ((select auth.uid()) = reporter_id and status = 'open');

-- ---------------------------------------------------------------------------------------------------
-- Table permissions. Newer Supabase projects don't grant access to new tables automatically.
-- Signed-out visitors (anon) get nothing; signed-in users get only what the policies above allow;
-- the server (service_role, the secret key) gets everything.
-- ---------------------------------------------------------------------------------------------------
grant usage on schema public to authenticated, service_role;
revoke all on public.user_data, public.call_recordings, public.reports from anon;
grant select, insert, update, delete on public.user_data to authenticated;
grant insert on public.call_recordings to authenticated;
grant insert on public.reports to authenticated;
grant all on public.user_data, public.call_recordings, public.reports to service_role;

-- ---------------------------------------------------------------------------------------------------
-- Storage: private bucket for recordings, upload-only for users
-- ---------------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('call-recordings', 'call-recordings', false, 26214400, array['audio/webm', 'audio/ogg', 'audio/mp4'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "upload own call recordings" on storage.objects;
create policy "upload own call recordings" on storage.objects for insert to authenticated
  with check (bucket_id = 'call-recordings' and (storage.foldername(name))[1] = (select auth.uid())::text);
-- No select/update/delete policies on this bucket: users can't read, replace or remove recordings.
