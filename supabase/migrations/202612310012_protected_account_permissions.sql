-- WYRP protected account-level roles and unified permission resolution.
-- web.dev and super.admin are deliberately separate from ranks and user groups.

create table if not exists public.protected_account_permissions (
  id uuid primary key default gen_random_uuid(),
  permission_key text not null unique check (permission_key in ('web.dev', 'super.admin')),
  profile_id uuid not null references public.profiles(id) on delete restrict,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now()
);

create unique index if not exists protected_account_permissions_profile_role_idx
  on public.protected_account_permissions(profile_id, permission_key);

alter table public.protected_account_permissions enable row level security;
revoke all on public.protected_account_permissions from anon, authenticated;

create table if not exists public.permission_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_profile_id uuid references public.profiles(id) on delete set null,
  action text not null,
  permission_key text,
  target_profile_id uuid references public.profiles(id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.permission_audit_log enable row level security;
revoke all on public.permission_audit_log from anon, authenticated;

insert into public.permissions(permission_key, description) values
  ('permission.create', 'Create permissions'),
  ('permission.edit', 'Edit permission names and descriptions'),
  ('permission.delete', 'Delete permissions'),
  ('fleet.manage', 'Manage fleet records and settings'),
  ('fleet.edit', 'Edit fleet records'),
  ('fleet.delete', 'Delete fleet records'),
  ('training.manage', 'Manage training programmes and settings'),
  ('traininggroup.manage', 'Manage training groups and settings'),
  ('training.edit', 'Edit training records'),
  ('traininggroup.edit', 'Edit training groups'),
  ('training.delete', 'Delete training records'),
  ('traininggroup.delete', 'Delete training groups'),
  ('usergroup.create', 'Create user groups'),
  ('usergroup.manage', 'Manage user groups and their permissions'),
  ('usergroup.delete', 'Delete user groups'),
  ('event.create', 'Create events'),
  ('event.manage', 'Manage events'),
  ('event.delete', 'Delete events'),
  ('application.create', 'Create and configure application forms'),
  ('application.manage', 'Manage applications and application forms'),
  ('application.delete', 'Delete applications and application forms'),
  ('applicant', 'Submit community applications'),
  ('member', 'Access member facilities and submit member forms'),
  ('form.create', 'Create forms'),
  ('form.manage', 'Manage forms'),
  ('form.delete', 'Delete forms'),
  ('news.create', 'Create news articles'),
  ('news.manage', 'Manage news articles'),
  ('news.delete', 'Delete news articles'),
  ('member.ban', 'Ban community members'),
  ('member.remove', 'Remove community members'),
  ('hr.view', 'View HR records and member directory'),
  ('hr.reviewer', 'Review applications at the HR stage'),
  ('cot.reviewer', 'Review applications at the Chief Officer Team stage'),
  -- Legacy keys retained while existing administration features migrate.
  ('ranks.read', 'View ranks'),
  ('ranks.create', 'Create ranks'),
  ('ranks.update', 'Update ranks'),
  ('ranks.delete', 'Delete ranks'),
  ('members.read', 'View members'),
  ('members.update', 'Update member profiles'),
  ('pages.manage', 'Manage website pages'),
  ('features.manage', 'Manage website features'),
  ('configuration.manage', 'Manage community configuration'),
  ('settings.manage', 'Manage website settings'),
  ('notifications.send', 'Send in-game Roblox notifications')
on conflict (permission_key) do update
set description = excluded.description;

-- The unique protected role is anchored to the existing Web Developer account.
insert into public.protected_account_permissions(permission_key, profile_id)
select 'web.dev', p.id
from public.profiles p
join public.ranks r on r.id = p.rank_id
where lower(r.name) = 'web developer'
on conflict (permission_key) do nothing;

create or replace function public.has_permission(requested_permission text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor_id uuid := (select auth.uid());
begin
  if actor_id is null then return false; end if;

  if exists (
    select 1 from public.protected_account_permissions pap
    where pap.profile_id = actor_id and pap.permission_key = 'web.dev'
  ) then
    return true;
  end if;

  -- super.admin is powerful but cannot create, edit or delete permission
  -- definitions, and cannot grant itself or anyone else web.dev authority.
  if exists (
    select 1 from public.protected_account_permissions pap
    where pap.profile_id = actor_id and pap.permission_key = 'super.admin'
  ) and requested_permission not in (
    'permission.create', 'permission.edit', 'permission.delete', 'web.dev', 'super.admin'
  ) then
    return true;
  end if;

  return exists (
    select 1
    from public.profiles p
    join public.ranks r on r.id = p.rank_id
    join public.rank_permissions rp on rp.rank_id = r.id
    join public.permissions perm on perm.id = rp.permission_id
    where p.id = actor_id and perm.permission_key = requested_permission
  ) or exists (
    select 1
    from public.profile_user_groups pug
    join public.user_group_permissions ugp on ugp.user_group_id = pug.user_group_id
    join public.permissions perm on perm.id = ugp.permission_id
    where pug.profile_id = actor_id and perm.permission_key = requested_permission
  );
end;
$$;

create or replace function public.get_my_permissions()
returns text[]
language sql
stable
security definer
set search_path = ''
as $
  select coalesce(array_agg(keys.permission_key order by keys.permission_key), '{}'::text[])
  from (
    select perm.permission_key
    from public.permissions perm
    where public.has_permission(perm.permission_key)
    union
    select pap.permission_key
    from public.protected_account_permissions pap
    where pap.profile_id = (select auth.uid())
  ) keys;
$;

create or replace function public.set_super_admin_account(target_profile_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare current_target uuid;
begin
  if not exists (
    select 1 from public.protected_account_permissions
    where profile_id = (select auth.uid()) and permission_key = 'web.dev'
  ) then
    raise exception 'Only the protected Web Developer account can change the Super Administrator assignment.';
  end if;

  select profile_id into current_target
  from public.protected_account_permissions
  where permission_key = 'super.admin'
  for update;

  if target_profile_id is null then
    delete from public.protected_account_permissions
    where permission_key = 'super.admin';
    insert into public.permission_audit_log(actor_profile_id, action, permission_key, target_profile_id, details)
    values ((select auth.uid()), 'protected_role_removed', 'super.admin', current_target, '{}'::jsonb);
    return;
  end if;

  if not exists (select 1 from public.profiles where id = target_profile_id) then
    raise exception 'The selected account does not exist.';
  end if;

  insert into public.protected_account_permissions(permission_key, profile_id, assigned_by)
  values ('super.admin', target_profile_id, (select auth.uid()))
  on conflict (permission_key) do update
  set profile_id = excluded.profile_id, assigned_by = excluded.assigned_by, assigned_at = now();

  insert into public.permission_audit_log(actor_profile_id, action, permission_key, target_profile_id, details)
  values ((select auth.uid()), 'protected_role_assigned', 'super.admin', target_profile_id,
    jsonb_build_object('previous_profile_id', current_target));
end;
$$;

revoke all on function public.has_permission(text) from public, anon;
revoke all on function public.get_my_permissions() from public, anon;
revoke all on function public.set_super_admin_account(uuid) from public, anon;
grant execute on function public.has_permission(text) to authenticated;
grant execute on function public.get_my_permissions() to authenticated;
grant execute on function public.set_super_admin_account(uuid) to authenticated;


-- Keep the Web Developer account protected even if its ordinary rank changes.
create or replace function public.prevent_protected_account_profile_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.protected_account_permissions pap
    where pap.profile_id = old.id and pap.permission_key = 'web.dev'
  ) and (select auth.uid()) is distinct from old.id then
    raise exception 'The protected Web Developer account cannot be modified or removed by another account.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_web_dev_profile_before_change on public.profiles;
create trigger protect_web_dev_profile_before_change
before update or delete on public.profiles
for each row execute procedure public.prevent_protected_account_profile_removal();
