create or replace function public.notify_recruitment_applicant_stage()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $function$
begin
  if new.stage is distinct from old.stage and new.stage <> 'submitted' then
    insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
    values (
      new.applicant_profile_id,
      new.id,
      'stage_update',
      case when new.stage = 'accepted' then 'Application accepted' else 'Application status updated' end,
      case
        when new.stage = 'accepted' then 'Congratulations — your application has been accepted. Use the links in this notification to join the members Discord and official Roblox community.'
        else 'Your application has moved to ' || replace(new.stage, '_', ' ') || '.'
      end
    );
  end if;
  if new.interview_at is distinct from old.interview_at
     or new.interview_location is distinct from old.interview_location
     or new.interview_details is distinct from old.interview_details then
    if new.interview_at is not null then
      insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
      values (
        new.applicant_profile_id, new.id, 'interview_update',
        'Interview details updated',
        'Your interview arrangements have been updated. Sign in to view the date, meeting method and instructions.'
      );
    end if;
  end if;
  return new;
end;
$function$;

create or replace function public.list_my_recruitment_notifications()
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
      when a.stage = 'accepted' and n.title = 'Application accepted'
      then coalesce((
        select setting_value ->> 'members'
        from public.community_settings
        where setting_key = 'discord_invites'
      ), '')
      else null
    end as members_discord_url,
    case
      when a.stage = 'accepted' and n.title = 'Application accepted'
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
