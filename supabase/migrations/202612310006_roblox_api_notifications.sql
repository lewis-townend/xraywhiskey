-- Roblox API permissions and queued in-game notifications.
create table if not exists public.roblox_notifications (
  id uuid primary key default gen_random_uuid(),
  roblox_user_id text not null check (roblox_user_id ~ '^[0-9]{1,20}$'),
  notification_style smallint not null check (notification_style between 1 and 3),
  title text not null check (length(title) between 1 and 100),
  description text not null check (length(description) between 1 and 1000),
  status text not null default 'pending' check (status in ('pending','delivered','expired')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '10 minutes'),
  delivered_at timestamptz
);

create index if not exists roblox_notifications_pending_user_idx
  on public.roblox_notifications (roblox_user_id, created_at)
  where status = 'pending';

alter table public.roblox_notifications enable row level security;

insert into public.permissions(permission_key, description)
values ('notifications.send', 'Send in-game Roblox notifications')
on conflict (permission_key) do nothing;

insert into public.rank_permissions(rank_id, permission_id)
select r.id, p.id
from public.ranks r
cross join public.permissions p
where r.name = 'Chief Constable' and p.permission_key = 'notifications.send'
on conflict do nothing;

create or replace function public.queue_roblox_notification(
  target_roblox_user_id text,
  notification_style smallint,
  notification_title text,
  notification_description text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare new_id uuid;
begin
  if not public.has_permission('notifications.send') then
    raise exception 'You do not have permission to send Roblox notifications.';
  end if;
  if target_roblox_user_id !~ '^[0-9]{1,20}$' then
    raise exception 'Enter a valid numeric Roblox UserId.';
  end if;
  if not exists (select 1 from public.profiles where roblox_id = target_roblox_user_id) then
    raise exception 'No WYRP member account is linked to that Roblox UserId.';
  end if;
  if notification_style not between 1 and 3 then
    raise exception 'Notification style must be 1, 2 or 3.';
  end if;
  if length(trim(notification_title)) not between 1 and 100 then
    raise exception 'The heading must be between 1 and 100 characters.';
  end if;
  if length(trim(notification_description)) not between 1 and 1000 then
    raise exception 'The message must be between 1 and 1000 characters.';
  end if;

  insert into public.roblox_notifications (
    roblox_user_id, notification_style, title, description, created_by
  ) values (
    target_roblox_user_id, notification_style, trim(notification_title),
    trim(notification_description), (select auth.uid())
  )
  returning id into new_id;

  return new_id;
end;
$$;

create or replace function public.get_roblox_permissions(target_roblox_user_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare result jsonb;
begin
  select jsonb_build_object(
    'linked', true,
    'robloxUserId', p.roblox_id,
    'memberId', p.id,
    'displayName', p.display_name,
    'discordId', p.discord_id,
    'serviceId', p.service_id,
    'divisionId', p.division_id,
    'rank', r.name,
    'rankSortId', r.sort_id,
    'permissionLevel', r.roblox_permission_level,
    'permissions', case
      when r.name = 'Web Developer' then (
        select coalesce(jsonb_agg(perm.permission_key order by perm.permission_key), '[]'::jsonb)
        from public.permissions perm
      )
      else (
        select coalesce(jsonb_agg(distinct all_permissions.permission_key), '[]'::jsonb)
        from (
          select perm.permission_key
          from public.rank_permissions rp
          join public.permissions perm on perm.id = rp.permission_id
          where rp.rank_id = r.id
          union
          select perm.permission_key
          from public.profile_user_groups pug
          join public.user_group_permissions ugp on ugp.user_group_id = pug.user_group_id
          join public.permissions perm on perm.id = ugp.permission_id
          where pug.profile_id = p.id
        ) all_permissions
      )
    end
  )
  into result
  from public.profiles p
  join public.ranks r on r.id = p.rank_id
  where p.roblox_id = target_roblox_user_id
  limit 1;

  return coalesce(result, jsonb_build_object('linked', false, 'robloxUserId', target_roblox_user_id, 'permissions', '[]'::jsonb));
end;
$$;

create or replace function public.claim_roblox_notifications(target_roblox_user_id text)
returns table (
  id uuid,
  notification_style smallint,
  title text,
  description text
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  return query
  update public.roblox_notifications n
  set status = 'delivered', delivered_at = now()
  where n.id in (
    select pending.id
    from public.roblox_notifications pending
    where pending.roblox_user_id = target_roblox_user_id
      and pending.status = 'pending'
      and pending.expires_at > now()
    order by pending.created_at
    limit 5
    for update skip locked
  )
  returning n.id, n.notification_style, n.title, n.description;
end;
$$;

revoke all on function public.get_roblox_permissions(text) from public, anon, authenticated;
revoke all on function public.claim_roblox_notifications(text) from public, anon, authenticated;
grant execute on function public.get_roblox_permissions(text) to service_role;
grant execute on function public.claim_roblox_notifications(text) to service_role;
grant execute on function public.queue_roblox_notification(text, smallint, text, text) to authenticated;
