-- 0002: sign in with a username instead of an email.
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.
-- Safe to run more than once.
--
-- Everyone who already has a login gets a username made from the part of their
-- email before the @ (for example anita.lee@company.com -> anita.lee).
-- The admin can change any username afterwards on the Managers & teams page.

alter table public.profiles add column if not exists username text;

-- Give existing people a username (adds 2, 3, ... if two emails start the same way).
with base as (
  select id, created_at,
         left(regexp_replace(lower(split_part(email, '@', 1)), '[^a-z0-9._-]', '', 'g'), 36) as b
  from public.profiles
  where username is null
), fixed as (
  select id, created_at, case when length(b) < 3 then b || '_user' else b end as b from base
), numbered as (
  select id, b, row_number() over (partition by b order by created_at, id) as n from fixed
)
update public.profiles p
set username = case when numbered.n = 1 then numbered.b else numbered.b || numbered.n end
from numbered
where p.id = numbered.id;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_username_format') then
    alter table public.profiles add constraint profiles_username_format
      check (username ~ '^[a-z0-9._-]{3,40}$');
  end if;
end $$;

create unique index if not exists profiles_username_key on public.profiles (username);
alter table public.profiles alter column username set not null;

-- See everyone's new username:
select full_name, role, username from public.profiles order by role, full_name;

-- Row-level security is unchanged: only admins can update profiles.
-- Username lookups at sign-in run on the server with the service role key;
-- nothing new is exposed to signed-out visitors.
