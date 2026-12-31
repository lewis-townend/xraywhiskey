create table if not exists public.recruitment_notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  application_id uuid not null references public.recruitment_applications(id) on delete cascade,
  notification_type text not null check (notification_type in ('stage_update','public_comment','interview_update')),
  title text not null check (char_length(title) between 1 and 160),
  message text not null check (char_length(message) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists recruitment_notifications_profile_created_idx
  on public.recruitment_notifications(profile_id, created_at desc);

alter table public.recruitment_notifications enable row level security;
drop policy if exists recruitment_notifications_select_own on public.recruitment_notifications;
create policy recruitment_notifications_select_own on public.recruitment_notifications
  for select to authenticated using (profile_id = auth.uid());
revoke all on public.recruitment_notifications from anon, authenticated;
grant select on public.recruitment_notifications to authenticated;

create or replace function public.list_my_recruitment_notifications()
returns table (
  id uuid, application_id uuid, notification_type text, title text,
  message text, created_at timestamptz, read_at timestamptz
)
language sql stable security definer set search_path = public
as $$
  select n.id, n.application_id, n.notification_type, n.title, n.message, n.created_at, n.read_at
  from public.recruitment_notifications n
  where n.profile_id = auth.uid()
  order by n.created_at desc
  limit 50;
$$;

create or replace function public.mark_recruitment_notification_read(target_notification_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  update public.recruitment_notifications
  set read_at = coalesce(read_at, now())
  where id = target_notification_id and profile_id = auth.uid();
  return found;
end;
$$;

create or replace function public.notify_recruitment_applicant_stage()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.stage is distinct from old.stage and new.stage <> 'submitted' then
    insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
    values (
      new.applicant_profile_id, new.id, 'stage_update',
      'Application status updated',
      'Your application has moved to ' || replace(new.stage, '_', ' ') || '.'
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
$$;

drop trigger if exists recruitment_application_notify_applicant on public.recruitment_applications;
create trigger recruitment_application_notify_applicant
  after update of stage, interview_at, interview_location, interview_details
  on public.recruitment_applications
  for each row execute function public.notify_recruitment_applicant_stage();

create or replace function public.notify_recruitment_applicant_comment()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  target_applicant uuid;
begin
  if new.visibility = 'public' then
    select applicant_profile_id into target_applicant
    from public.recruitment_applications where id = new.application_id;
    if target_applicant is not null and new.author_profile_id <> target_applicant then
      insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
      values (
        target_applicant, new.application_id, 'public_comment',
        'New recruitment team message',
        'The recruitment team has added a message to your application.'
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists recruitment_comment_notify_applicant on public.recruitment_application_comments;
create trigger recruitment_comment_notify_applicant
  after insert on public.recruitment_application_comments
  for each row execute function public.notify_recruitment_applicant_comment();

revoke all on function public.list_my_recruitment_notifications() from public, anon;
revoke all on function public.mark_recruitment_notification_read(uuid) from public, anon;
grant execute on function public.list_my_recruitment_notifications() to authenticated;
grant execute on function public.mark_recruitment_notification_read(uuid) to authenticated;