-- West Yorkshire Roleplay: initial account and RBAC schema
-- Run this migration in Supabase SQL Editor before using the account page.

create extension if not exists pgcrypto;

create table if not exists public.ranks (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  sort_id integer not null unique,
  description text not null default '',
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.permissions (
  id uuid primary key default gen_random_uuid(),
  permission_key text not null unique,
  description text not null default ''
);

create table if not exists public.rank_permissions (
  rank_id uuid not null references public.ranks(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (rank_id, permission_id)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Member',
  rank_id uuid references public.ranks(id) on delete set null,
  created_at timestamptz not null default now()
);

insert into public.ranks (name, sort_id, description, is_system)
values
  ('WEBDEV', 0, 'System super administrator. Restricted to the designated account.', true),
  ('OWNER', 10, 'Community super administrator.', true),
  ('MEMBER', 1000, 'Default community member rank.', true)
on conflict (name) do nothing;

insert into public.permissions (permission_key, description) values
  ('ranks.read', 'View community ranks'),
  ('ranks.create', 'Create ranks'),
  ('ranks.update', 'Edit ranks'),
  ('ranks.delete', 'Delete ranks'),
  ('members.read', 'View community members'),
  ('members.update', 'Manage member accounts and ranks'),
  ('pages.manage', 'Manage page access rules'),
  ('features.manage', 'Manage community features')
on conflict (permission_key) do nothing;

-- OWNER receives all ordinary community-management permissions.
insert into public.rank_permissions (rank_id, permission_id)
select r.id, p.id from public.ranks r cross join public.permissions p
where r.name = 'OWNER'
on conflict do nothing;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_rank uuid;
  account_email text;
begin
  account_email := lower(coalesce(new.email, ''));
  select id into assigned_rank from public.ranks
  where name = case when account_email = 'lewis.s.townend@icloud.com' then 'WEBDEV' else 'MEMBER' end;

  insert into public.profiles (id, display_name, rank_id)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Member'),
    assigned_rank
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_wyrp on auth.users;
create trigger on_auth_user_created_wyrp
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill accounts that existed before this migration was installed.
insert into public.profiles (id, display_name, rank_id)
select
  u.id,
  coalesce(nullif(trim(u.raw_user_meta_data ->> 'display_name'), ''), 'Member'),
  r.id
from auth.users u
join public.ranks r
  on r.name = case
    when lower(coalesce(u.email, '')) = 'lewis.s.townend@icloud.com' then 'WEBDEV'
    else 'MEMBER'
  end
on conflict (id) do nothing;

create or replace function public.has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles pr
    join public.ranks r on r.id = pr.rank_id
    left join public.rank_permissions rp on rp.rank_id = r.id
    left join public.permissions p on p.id = rp.permission_id
    where pr.id = (select auth.uid())
      and (r.name = 'WEBDEV' or p.permission_key = required_permission)
  );
$$;

alter table public.ranks enable row level security;
alter table public.permissions enable row level security;
alter table public.rank_permissions enable row level security;
alter table public.profiles enable row level security;

create policy "Authenticated users can view ranks"
on public.ranks for select to authenticated using (true);

create policy "Admins can manage custom ranks"
on public.ranks for insert to authenticated
with check (
  public.has_permission('ranks.create')
  and name <> 'WEBDEV'
  and is_system = false
);

create policy "Admins can update custom ranks"
on public.ranks for update to authenticated
using (public.has_permission('ranks.update') and is_system = false and name <> 'WEBDEV')
with check (public.has_permission('ranks.update') and is_system = false and name <> 'WEBDEV');

create policy "Admins can delete custom ranks"
on public.ranks for delete to authenticated
using (public.has_permission('ranks.delete') and is_system = false and name <> 'WEBDEV');

create policy "Authenticated users can view permissions"
on public.permissions for select to authenticated using (true);

create policy "WEBDEV can manage permissions"
on public.permissions for all to authenticated
using (public.has_permission('ranks.update'))
with check (public.has_permission('ranks.update'));

create policy "Users can view rank permissions"
on public.rank_permissions for select to authenticated using (true);

create policy "Authorised admins can manage rank permissions"
on public.rank_permissions for all to authenticated
using (public.has_permission('ranks.update'))
with check (public.has_permission('ranks.update'));

create policy "Users can view their own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.has_permission('members.read'));

create or replace function public.protect_profile_rank()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.rank_id is distinct from old.rank_id
     and not public.has_permission('members.update') then
    raise exception 'You are not allowed to change your rank.';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_rank_before_update on public.profiles;
create trigger protect_profile_rank_before_update
  before update on public.profiles
  for each row execute procedure public.protect_profile_rank();

create policy "Users can update their own display name"
on public.profiles for update to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- Important: no client-side INSERT policy and no policy allowing users to edit rank_id.
-- Profile rows and initial rank assignment are created by the trusted auth trigger.
