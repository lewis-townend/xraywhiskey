create table if not exists public.community_form_notifications (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid not null references public.profiles(id) on delete cascade,
 submission_id uuid not null references public.community_library_submissions(id) on delete cascade,
 notification_type text not null check (notification_type in ('new_submission','status_update','comment')),
 title text not null,
 message text not null,
 created_at timestamptz not null default now(),
 read_at timestamptz
);
create index if not exists community_form_notifications_profile_created_idx on public.community_form_notifications(profile_id,created_at desc);
alter table public.community_form_notifications enable row level security;
revoke all on public.community_form_notifications from anon,authenticated;
grant select on public.community_form_notifications to authenticated;
grant update(read_at) on public.community_form_notifications to authenticated;
create policy community_form_notifications_own_read on public.community_form_notifications for select to authenticated using(profile_id=auth.uid());
create policy community_form_notifications_own_update on public.community_form_notifications for update to authenticated using(profile_id=auth.uid()) with check(profile_id=auth.uid());

create or replace function public.list_my_community_form_notifications()
returns table(id uuid,submission_id uuid,notification_type text,title text,message text,created_at timestamptz,read_at timestamptz)
language sql stable security invoker set search_path=public,pg_temp as $$
 select n.id,n.submission_id,n.notification_type,n.title,n.message,n.created_at,n.read_at
 from public.community_form_notifications n where n.profile_id=auth.uid()
 order by n.created_at desc limit 50
$$;
create or replace function public.mark_community_form_notification_read(target_notification_id uuid)
returns boolean language plpgsql security invoker set search_path=public,pg_temp as $$
begin
 update public.community_form_notifications set read_at=coalesce(read_at,now())
 where id=target_notification_id and profile_id=auth.uid();
 return found;
end; $$;
revoke all on function public.list_my_community_form_notifications() from public,anon;
revoke all on function public.mark_community_form_notification_read(uuid) from public,anon;
grant execute on function public.list_my_community_form_notifications() to authenticated;
grant execute on function public.mark_community_form_notification_read(uuid) to authenticated;

create or replace function public.notify_community_form_submission()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare form_title text;
begin
 select title into form_title from public.community_library_items where id=new.item_id;
 insert into public.community_form_notifications(profile_id,submission_id,notification_type,title,message)
 select distinct recipients.profile_id,new.id,'new_submission','New form submission',coalesce(form_title,'A form')||' has a new submission.'
 from (
  select pug.profile_id from public.community_library_items i join public.profile_user_groups pug on pug.user_group_id=any(i.responsible_user_group_ids) where i.id=new.item_id
  union
  select p.id from public.profiles p where public.profile_has_recruitment_permission(p.id,'forms_documents.manage')
 ) recipients
 where recipients.profile_id is not null and recipients.profile_id<>new.applicant_profile_id;
 return new;
end; $$;

create or replace function public.notify_community_form_status()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare form_title text;
begin
 if new.status is distinct from old.status then
  select title into form_title from public.community_library_items where id=new.item_id;
  insert into public.community_form_notifications(profile_id,submission_id,notification_type,title,message)
  values(new.applicant_profile_id,new.id,'status_update','Form status updated',coalesce(form_title,'Your form')||' is now '||replace(new.status,'_',' ')||'.');
 end if;
 return new;
end; $$;

create or replace function public.notify_community_form_comment()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare applicant uuid; form_title text; responsible text[]; viewers text[];
begin
 if new.visibility<>'public' then return new; end if;
 select s.applicant_profile_id,i.title,i.responsible_user_group_ids,i.response_viewer_user_group_ids
 into applicant,form_title,responsible,viewers
 from public.community_library_submissions s join public.community_library_items i on i.id=s.item_id where s.id=new.submission_id;
 insert into public.community_form_notifications(profile_id,submission_id,notification_type,title,message)
 select distinct recipients.profile_id,new.submission_id,'comment','New form comment',coalesce(form_title,'A form')||' has a new comment.'
 from (
  select applicant as profile_id where new.author_profile_id<>applicant
  union
  select pug.profile_id from public.profile_user_groups pug where new.author_profile_id=applicant and (pug.user_group_id=any(responsible) or pug.user_group_id=any(viewers))
  union
  select p.id from public.profiles p where new.author_profile_id=applicant and public.profile_has_recruitment_permission(p.id,'forms_documents.manage')
 ) recipients
 where recipients.profile_id is not null and recipients.profile_id<>new.author_profile_id;
 return new;
end; $$;
create trigger community_form_submission_notify after insert on public.community_library_submissions for each row execute function public.notify_community_form_submission();
create trigger community_form_status_notify after update of status on public.community_library_submissions for each row execute function public.notify_community_form_status();
create trigger community_form_comment_notify after insert on public.community_library_submission_comments for each row execute function public.notify_community_form_comment();
