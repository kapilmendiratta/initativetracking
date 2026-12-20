-- Team Tracker: initial schema
-- Run this once in Supabase: Dashboard > SQL Editor > New query > paste > Run.

-- ---------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------
create type public.app_role as enum ('admin', 'manager', 'member');
create type public.activity_status as enum ('submitted', 'reviewed');
create type public.rec_kind as enum ('training', 'recommendation');
create type public.rec_status as enum ('suggested', 'in_progress', 'completed', 'not_needed');

-- ---------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  job_title text,
  role public.app_role not null default 'member',
  manager_id uuid references public.profiles (id) on delete set null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index profiles_manager_idx on public.profiles (manager_id);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  activity_date date not null,
  category text not null,
  related_project text,
  description text not null default '',
  impact text not null default '',
  evidence_url text,
  status public.activity_status not null default 'submitted',
  is_highlight boolean not null default false,
  highlight_summary text,
  manager_comment text,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint highlight_needs_review check (not is_highlight or status = 'reviewed')
);
create index activities_member_date_idx on public.activities (member_id, activity_date);

create table public.one_on_ones (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  manager_id uuid references public.profiles (id) on delete set null default auth.uid(),
  meeting_date date not null default current_date,
  topics text not null default '',
  projects text,
  action_items text,
  member_comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index one_on_ones_member_idx on public.one_on_ones (member_id, meeting_date);

create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  manager_id uuid references public.profiles (id) on delete set null default auth.uid(),
  kind public.rec_kind not null default 'training',
  topic text not null check (length(trim(topic)) > 0),
  reason text,
  resource text,
  target_date date,
  status public.rec_status not null default 'suggested',
  completion_note text,
  completed_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index recommendations_member_idx on public.recommendations (member_id);

-- Ratings: visible to the team member's manager ONLY.
-- Team members and the admin have no access to this table.
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.profiles (id) on delete cascade,
  manager_id uuid references public.profiles (id) on delete set null default auth.uid(),
  year int not null check (year between 2000 and 2100),
  period text not null default 'year' check (period in ('year', 'Q1', 'Q2', 'Q3', 'Q4')),
  rating int check (rating between 1 and 5),
  comments text,
  updated_at timestamptz not null default now(),
  unique (member_id, year, period)
);

-- ---------------------------------------------------------------
-- Helper functions (security definer so policies don't recurse)
-- ---------------------------------------------------------------
create or replace function public.my_role()
returns public.app_role
language sql stable security definer set search_path = public
as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(public.my_role() = 'admin', false)
$$;

create or replace function public.my_manager_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select manager_id from public.profiles where id = auth.uid()
$$;

-- True when the signed-in user is an active manager and `member` reports to them.
create or replace function public.is_manager_of(member uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.profiles m
    join public.profiles p on p.manager_id = m.id
    where m.id = auth.uid() and m.role = 'manager' and m.active and p.id = member
  )
$$;

-- True for the team member themselves (and only while their account is active).
create or replace function public.is_self(member uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and id = member and active)
$$;

-- Trusted callers: the service role (server-side admin actions) and the SQL editor.
create or replace function public.is_trusted_caller()
returns boolean
language sql stable
as $$
  select auth.uid() is null or coalesce(auth.role(), '') = 'service_role'
$$;

-- ---------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger activities_touch before update on public.activities
  for each row execute function public.touch_updated_at();
create trigger one_on_ones_touch before update on public.one_on_ones
  for each row execute function public.touch_updated_at();
create trigger recommendations_touch before update on public.recommendations
  for each row execute function public.touch_updated_at();
create trigger ratings_touch before update on public.ratings
  for each row execute function public.touch_updated_at();

-- A team member's manager must be a manager.
create or replace function public.check_profile()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.role <> 'member' then
    new.manager_id = null;
  end if;
  if new.manager_id is not null then
    if new.manager_id = new.id then
      raise exception 'A person cannot be their own manager';
    end if;
    if not exists (select 1 from public.profiles where id = new.manager_id and role = 'manager') then
      raise exception 'manager_id must point to a manager';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_check before insert or update on public.profiles
  for each row execute function public.check_profile();

-- Team members may only change their own content fields, and only while "submitted".
create or replace function public.guard_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_caller() or public.is_manager_of(old.member_id) then
    if new.member_id <> old.member_id and not public.is_trusted_caller() then
      raise exception 'Activities cannot be moved to another person';
    end if;
    return new;
  end if;
  if new.member_id <> old.member_id
     or new.status <> old.status
     or new.is_highlight <> old.is_highlight
     or new.highlight_summary is distinct from old.highlight_summary
     or new.manager_comment is distinct from old.manager_comment
     or new.created_by is distinct from old.created_by then
    raise exception 'Only the manager can review, comment on or highlight an activity';
  end if;
  return new;
end $$;

create trigger activities_guard before update on public.activities
  for each row execute function public.guard_activity();

-- Team members may only add their comment to a 1:1 note.
create or replace function public.guard_one_on_one()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_caller() or public.is_manager_of(old.member_id) then
    return new;
  end if;
  if new.member_id <> old.member_id
     or new.manager_id is distinct from old.manager_id
     or new.meeting_date <> old.meeting_date
     or new.topics <> old.topics
     or new.projects is distinct from old.projects
     or new.action_items is distinct from old.action_items then
    raise exception 'Team members can only add a comment to a 1:1 note';
  end if;
  return new;
end $$;

create trigger one_on_ones_guard before update on public.one_on_ones
  for each row execute function public.guard_one_on_one();

-- Team members may only update progress on a recommendation.
create or replace function public.guard_recommendation()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.is_trusted_caller() or public.is_manager_of(old.member_id) then
    return new;
  end if;
  if new.member_id <> old.member_id
     or new.manager_id is distinct from old.manager_id
     or new.kind <> old.kind
     or new.topic <> old.topic
     or new.reason is distinct from old.reason
     or new.resource is distinct from old.resource
     or new.target_date is distinct from old.target_date
     or new.status = 'not_needed' then
    raise exception 'Team members can only update progress on a recommendation';
  end if;
  return new;
end $$;

create trigger recommendations_guard before update on public.recommendations
  for each row execute function public.guard_recommendation();

-- ---------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.activities enable row level security;
alter table public.one_on_ones enable row level security;
alter table public.recommendations enable row level security;
alter table public.ratings enable row level security;

-- profiles
create policy "profiles: read own, team, manager; admin reads all"
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_admin()
    or (manager_id = auth.uid() and public.my_role() = 'manager')
    or id = public.my_manager_id()
  );
create policy "profiles: admin inserts" on public.profiles for insert to authenticated
  with check (public.is_admin());
create policy "profiles: admin updates" on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy "profiles: admin deletes" on public.profiles for delete to authenticated
  using (public.is_admin() and id <> auth.uid());

-- activities
create policy "activities: member or their manager reads" on public.activities for select to authenticated
  using (public.is_self(member_id) or public.is_manager_of(member_id));
create policy "activities: member adds own, manager adds for team" on public.activities for insert to authenticated
  with check (
    (public.is_self(member_id) and status = 'submitted' and not is_highlight and manager_comment is null)
    or public.is_manager_of(member_id)
  );
create policy "activities: member edits own until reviewed, manager team" on public.activities for update to authenticated
  using ((public.is_self(member_id) and status = 'submitted') or public.is_manager_of(member_id))
  with check ((public.is_self(member_id) and status = 'submitted') or public.is_manager_of(member_id));
create policy "activities: member deletes own until reviewed, manager team" on public.activities for delete to authenticated
  using ((public.is_self(member_id) and status = 'submitted') or public.is_manager_of(member_id));

-- one_on_ones
create policy "1:1s: member or their manager reads" on public.one_on_ones for select to authenticated
  using (public.is_self(member_id) or public.is_manager_of(member_id));
create policy "1:1s: manager adds" on public.one_on_ones for insert to authenticated
  with check (public.is_manager_of(member_id) and manager_id = auth.uid());
create policy "1:1s: manager edits, member comments" on public.one_on_ones for update to authenticated
  using (public.is_self(member_id) or public.is_manager_of(member_id))
  with check (public.is_self(member_id) or public.is_manager_of(member_id));
create policy "1:1s: manager deletes" on public.one_on_ones for delete to authenticated
  using (public.is_manager_of(member_id));

-- recommendations
create policy "recs: member or their manager reads" on public.recommendations for select to authenticated
  using (public.is_self(member_id) or public.is_manager_of(member_id));
create policy "recs: manager adds" on public.recommendations for insert to authenticated
  with check (public.is_manager_of(member_id) and manager_id = auth.uid());
create policy "recs: manager edits, member updates progress" on public.recommendations for update to authenticated
  using (public.is_self(member_id) or public.is_manager_of(member_id))
  with check (public.is_self(member_id) or public.is_manager_of(member_id));
create policy "recs: manager deletes" on public.recommendations for delete to authenticated
  using (public.is_manager_of(member_id));

-- ratings: manager only. No policy for team members or admin = no access.
create policy "ratings: manager reads" on public.ratings for select to authenticated
  using (public.is_manager_of(member_id));
create policy "ratings: manager adds" on public.ratings for insert to authenticated
  with check (public.is_manager_of(member_id) and manager_id = auth.uid());
create policy "ratings: manager edits" on public.ratings for update to authenticated
  using (public.is_manager_of(member_id)) with check (public.is_manager_of(member_id));
create policy "ratings: manager deletes" on public.ratings for delete to authenticated
  using (public.is_manager_of(member_id));

-- ---------------------------------------------------------------
-- Grants (signed-in users only; RLS above decides which rows)
-- ---------------------------------------------------------------
revoke all on public.profiles, public.activities, public.one_on_ones, public.recommendations, public.ratings from anon;
grant select, insert, update, delete on public.profiles, public.activities, public.one_on_ones, public.recommendations, public.ratings to authenticated;
grant all on public.profiles, public.activities, public.one_on_ones, public.recommendations, public.ratings to service_role;
grant execute on function public.my_role(), public.is_admin(), public.my_manager_id(), public.is_manager_of(uuid), public.is_self(uuid), public.is_trusted_caller() to authenticated, service_role;
