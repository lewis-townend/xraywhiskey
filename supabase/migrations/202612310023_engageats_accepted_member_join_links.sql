-- Only accepted applicants may retrieve the members Discord invite.
-- Keep the public Discord endpoint limited to the public invite.
create or replace function public.get_public_discord_invites()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'public', coalesce((
      select setting_value ->> 'public'
      from public.community_settings
      where setting_key = 'discord_invites'
    ), ''),
    'members', ''
  );
$function$;

revoke all on function public.get_public_discord_invites() from public;
grant execute on function public.get_public_discord_invites() to anon, authenticated;

create or replace function public.get_my_member_discord_invite()
returns text
language sql
stable
security definer
set search_path = 'public'
as $function$
  select case
    when auth.uid() is not null and exists (
      select 1
      from public.recruitment_applications a
      where a.applicant_profile_id = auth.uid()
        and a.stage = 'accepted'
    )
    then coalesce((
      select setting_value ->> 'members'
      from public.community_settings
      where setting_key = 'discord_invites'
    ), '')
    else ''
  end;
$function$;

revoke all on function public.get_my_member_discord_invite() from public, anon;
grant execute on function public.get_my_member_discord_invite() to authenticated;

drop function if exists public.list_my_recruitment_notifications();

create function public.list_my_recruitment_notifications()
returns table (
  id uuid,
  application_id uuid,
  notification_type text,
  title text,
  message text,
  created_at timestamptz,
  read_at timestamptz,
  members_discord_url text,
  roblox_group_url text
)
language sql
stable
security definer
set search_path = 'public'
as $function$
  select
    n.id,
    n.application_id,
    n.notification_type,
    n.title,
    n.message,
    n.created_at,
    n.read_at,
    case
      when a.stage = 'accepted' and n.notification_type = 'stage_update'
      then coalesce((
        select setting_value ->> 'members'
        from public.community_settings
        where setting_key = 'discord_invites'
      ), '')
      else null
    end as members_discord_url,
    case
      when a.stage = 'accepted' and n.notification_type = 'stage_update'
      then 'https://www.roblox.com/communities/15401150/West-Yorkshire-Roleplay-Official#!/about'
      else null
    end as roblox_group_url
  from public.recruitment_notifications n
  join public.recruitment_applications a on a.id = n.application_id
  where n.profile_id = auth.uid()
  order by n.created_at desc
  limit 50;
$function$;

revoke all on function public.list_my_recruitment_notifications() from public, anon;
grant execute on function public.list_my_recruitment_notifications() to authenticated;
