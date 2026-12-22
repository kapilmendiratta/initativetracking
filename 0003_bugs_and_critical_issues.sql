-- 0003: Known bugs and Gen Ops critical issues.
-- Run once in Supabase: SQL Editor -> New query -> paste this whole file -> Run.
-- Safe to run more than once. It only adds three new tables; existing data isn't touched.
--
-- Who can do what (both lists are shared by the whole team):
--   everyone with an active login     reads
--   managers and the admin            add, update and delete
--   team members given update rights  add and update
-- The admin can give update rights to any team member, a manager to their own team.

create table if not exists public.known_bugs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  related_incidents text,
  description text not null check (length(trim(description)) > 0),
  permanent_fix text,
  next_action text not null check (length(trim(next_action)) > 0),
  notes text,
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.critical_issues (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  issue_type text not null check (length(trim(issue_type)) > 0),
  related_incidents text,
  description text not null check (length(trim(description)) > 0),
  comments text,
  created_by uuid references public.profiles (id) on delete set null,
  created_by_name text,
  updated_by_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Records who added and last updated an entry, and when.
-- Done here so nobody can enter someone else's name from the browser.
create or replace function public.stamp_ops_entry()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  who text;
begin
  select full_name into who from public.profiles where id = auth.uid();
  new.updated_at = now();
  if tg_op = 'INSERT' then
    new.created_at = now();
    new.created_by = auth.uid();
    new.created_by_name = who;
    new.updated_by_name = who;
  else
    new.created_at = old.created_at;
    -- Allows only the automatic clearing that happens when a login is deleted.
    if new.created_by is not null then
      new.created_by = old.created_by;
    end if;
    new.created_by_name = old.created_by_name;
    new.updated_by_name = coalesce(who, old.updated_by_name);
  end if;
  return new;
end $$;

drop trigger if exists known_bugs_stamp on public.known_bugs;
create trigger known_bugs_stamp before insert or update on public.known_bugs
  for each row execute function public.stamp_ops_entry();
drop trigger if exists critical_issues_stamp on public.critical_issues;
create trigger critical_issues_stamp before insert or update on public.critical_issues
  for each row execute function public.stamp_ops_entry();

-- Team members who were given update rights (one right covers both lists).
create table if not exists public.ops_editors (
  member_id uuid primary key references public.profiles (id) on delete cascade,
  granted_by uuid references public.profiles (id) on delete set null default auth.uid(),
  granted_at timestamptz not null default now()
);

create or replace function public.can_update_ops()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce(
    public.my_role() in ('admin', 'manager')
    or (public.my_role() = 'member' and exists (select 1 from public.ops_editors where member_id = auth.uid())),
    false)
$$;
grant execute on function public.can_update_ops() to authenticated, service_role;

alter table public.ops_editors enable row level security;
drop policy if exists "editors: self, manager or admin reads" on public.ops_editors;
create policy "editors: self, manager or admin reads" on public.ops_editors for select to authenticated
  using (public.is_self(member_id) or public.is_manager_of(member_id) or public.is_admin());
drop policy if exists "editors: manager or admin gives" on public.ops_editors;
create policy "editors: manager or admin gives" on public.ops_editors for insert to authenticated
  with check ((public.is_manager_of(member_id) or public.is_admin()) and granted_by = auth.uid());
drop policy if exists "editors: manager or admin removes" on public.ops_editors;
create policy "editors: manager or admin removes" on public.ops_editors for delete to authenticated
  using (public.is_manager_of(member_id) or public.is_admin());

-- Access rules. my_role() is empty for signed-out and deactivated people.
alter table public.known_bugs enable row level security;
alter table public.critical_issues enable row level security;

drop policy if exists "bugs: team reads" on public.known_bugs;
create policy "bugs: team reads" on public.known_bugs for select to authenticated
  using (public.my_role() is not null);
drop policy if exists "bugs: editors add" on public.known_bugs;
create policy "bugs: editors add" on public.known_bugs for insert to authenticated
  with check (public.can_update_ops());
drop policy if exists "bugs: editors update" on public.known_bugs;
create policy "bugs: editors update" on public.known_bugs for update to authenticated
  using (public.can_update_ops()) with check (public.can_update_ops());
drop policy if exists "bugs: manager or admin deletes" on public.known_bugs;
create policy "bugs: manager or admin deletes" on public.known_bugs for delete to authenticated
  using (public.my_role() in ('manager', 'admin'));

drop policy if exists "issues: team reads" on public.critical_issues;
create policy "issues: team reads" on public.critical_issues for select to authenticated
  using (public.my_role() is not null);
drop policy if exists "issues: editors add" on public.critical_issues;
create policy "issues: editors add" on public.critical_issues for insert to authenticated
  with check (public.can_update_ops());
drop policy if exists "issues: editors update" on public.critical_issues;
create policy "issues: editors update" on public.critical_issues for update to authenticated
  using (public.can_update_ops()) with check (public.can_update_ops());
drop policy if exists "issues: manager or admin deletes" on public.critical_issues;
create policy "issues: manager or admin deletes" on public.critical_issues for delete to authenticated
  using (public.my_role() in ('manager', 'admin'));

revoke all on public.known_bugs, public.critical_issues, public.ops_editors from anon;
grant select, insert, update, delete on public.known_bugs, public.critical_issues to authenticated;
grant select, insert, delete on public.ops_editors to authenticated;
grant all on public.known_bugs, public.critical_issues, public.ops_editors to service_role;

-- Let the app see the new tables straight away.
notify pgrst, 'reload schema';
