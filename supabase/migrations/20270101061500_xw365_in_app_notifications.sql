create table if not exists public.xw365_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  message_id uuid not null references public.xw365_messages(id) on delete cascade,
  notification_type text not null default 'new_message' check (notification_type = 'new_message'),
  title text not null,
  message text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (profile_id, message_id)
);
alter table public.xw365_notifications enable row level security;
revoke all on public.xw365_notifications from anon, authenticated;
grant select on public.xw365_notifications to authenticated;
drop policy if exists "Members read their XW365 notifications" on public.xw365_notifications;
create policy "Members read their XW365 notifications" on public.xw365_notifications
 for select to authenticated using (profile_id = (select auth.uid()));

create or replace function public.xw365_create_message_notifications()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  sender_name text;
  recipient_ids uuid[];
begin
  select coalesce(nullif(btrim(p.display_name), ''), 'A WYRP member')
    into sender_name from public.profiles p where p.id = new.sender_profile_id;
  recipient_ids := array_append(coalesce(new.cc_profile_ids, '{}'::uuid[]), new.recipient_profile_id);
  insert into public.xw365_notifications(profile_id, message_id, title, message)
  select distinct target_id, new.id,
    'New XW365 email',
    left(coalesce(sender_name, 'A WYRP member') || ' sent you an internal email: ' || coalesce(nullif(new.subject,''),'(no subject)'), 500)
  from unnest(recipient_ids) as target_id
  where target_id is not null and target_id <> new.sender_profile_id
  on conflict (profile_id, message_id) do nothing;
  return new;
end;
$$;
revoke all on function public.xw365_create_message_notifications() from public, anon, authenticated;
drop trigger if exists xw365_message_notification_trigger on public.xw365_messages;
create trigger xw365_message_notification_trigger
 after insert on public.xw365_messages
 for each row execute function public.xw365_create_message_notifications();

create or replace function public.list_my_xw365_notifications()
returns table(id uuid, message_id uuid, notification_type text, title text, message text, created_at timestamptz, read_at timestamptz)
language sql stable security definer set search_path = '' as $$
 select n.id,n.message_id,n.notification_type,n.title,n.message,n.created_at,n.read_at
 from public.xw365_notifications n
 where n.profile_id = (select auth.uid())
 order by n.created_at desc limit 50;
$$;
revoke all on function public.list_my_xw365_notifications() from public, anon;
grant execute on function public.list_my_xw365_notifications() to authenticated;

create or replace function public.mark_xw365_notification_read(target_notification_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
 if auth.uid() is null then raise exception 'Sign in to use notifications.'; end if;
 update public.xw365_notifications set read_at = coalesce(read_at, now())
 where id = target_notification_id and profile_id = (select auth.uid());
 return found;
end;
$$;
revoke all on function public.mark_xw365_notification_read(uuid) from public, anon;
grant execute on function public.mark_xw365_notification_read(uuid) to authenticated;