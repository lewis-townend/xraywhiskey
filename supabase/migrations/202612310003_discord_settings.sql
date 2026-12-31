-- Configurable public and members Discord invite links.
create table if not exists public.community_settings (
  setting_key text primary key,
  setting_value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.community_settings enable row level security;

insert into public.permissions(permission_key, description)
values ('settings.manage', 'Manage community settings')
on conflict (permission_key) do nothing;
insert into public.rank_permissions(rank_id, permission_id)
select r.id, p.id from public.ranks r cross join public.permissions p
where r.name = 'OWNER' and p.permission_key = 'settings.manage'
on conflict do nothing;

create or replace function public.get_public_discord_invites()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select coalesce((select setting_value from public.community_settings where setting_key='discord_invites'),
    '{"members":"","public":""}'::jsonb);
$$;

create or replace function public.update_discord_invites(members_url text, public_url text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  if not public.has_permission('settings.manage') then
    raise exception 'You do not have permission to manage community settings.';
  end if;
  if members_url !~ '^https://(discord[.]gg/|discord[.]com/invite/)[A-Za-z0-9-]+/?$'
    or public_url !~ '^https://(discord[.]gg/|discord[.]com/invite/)[A-Za-z0-9-]+/?$' then
    raise exception 'Enter valid HTTPS Discord invite URLs.';
  end if;
  insert into public.community_settings(setting_key, setting_value, updated_at)
  values ('discord_invites', jsonb_build_object('members',members_url,'public',public_url), now())
  on conflict (setting_key) do update set setting_value=excluded.setting_value, updated_at=now();
  return jsonb_build_object('success',true);
end;
$$;
grant execute on function public.get_public_discord_invites() to anon, authenticated;
grant execute on function public.update_discord_invites(text,text) to authenticated;
