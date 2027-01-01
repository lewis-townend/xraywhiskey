-- Mirror already-authorised Engageats notifications to each linked Roblox account.
alter table public.roblox_notifications
  add column if not exists source_recruitment_notification_id uuid
    references public.recruitment_notifications(id) on delete cascade;

create unique index if not exists roblox_notifications_recruitment_source_uidx
  on public.roblox_notifications(source_recruitment_notification_id)
  where source_recruitment_notification_id is not null;

create or replace function public.queue_recruitment_notification_for_roblox()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  linked_roblox_user_id text;
  safe_title text;
  safe_description text;
begin
  select p.roblox_id
    into linked_roblox_user_id
  from public.profiles p
  where p.id = new.profile_id
    and p.roblox_id is not null
    and p.roblox_id ~ '^[0-9]{1,20}$';

  if linked_roblox_user_id is null then
    return new;
  end if;

  safe_title := left(trim(coalesce(new.title, 'Engageats notification')), 100);
  safe_description := left(trim(coalesce(new.message, 'You have a new Engageats notification.')), 1000);

  if safe_title = '' then safe_title := 'Engageats notification'; end if;
  if safe_description = '' then safe_description := 'You have a new Engageats notification.'; end if;

  insert into public.roblox_notifications (
    roblox_user_id, notification_style, title, description,
    source_recruitment_notification_id, expires_at
  )
  values (
    linked_roblox_user_id, 1, safe_title, safe_description,
    new.id, now() + interval '10 minutes'
  )
  on conflict (source_recruitment_notification_id)
    where source_recruitment_notification_id is not null
    do nothing;

  return new;
end;
$$;

revoke all on function public.queue_recruitment_notification_for_roblox()
  from public, anon, authenticated;

drop trigger if exists recruitment_notification_to_roblox
  on public.recruitment_notifications;

create trigger recruitment_notification_to_roblox
after insert on public.recruitment_notifications
for each row
execute function public.queue_recruitment_notification_for_roblox();

comment on function public.queue_recruitment_notification_for_roblox() is
  'Mirrors an already-authorised Engageats notification to the linked Roblox account only.';
