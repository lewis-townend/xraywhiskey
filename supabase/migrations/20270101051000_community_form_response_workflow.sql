alter table public.community_library_submissions
 add column if not exists status text not null default 'pending',
 add column if not exists status_updated_at timestamptz not null default now(),
 add column if not exists status_updated_by uuid references public.profiles(id) on delete set null;
alter table public.community_library_submissions drop constraint if exists community_library_submissions_status_check;
alter table public.community_library_submissions add constraint community_library_submissions_status_check check (status in ('pending','in_progress','approved','rejected'));
create table if not exists public.community_library_submission_comments (
 id uuid primary key default gen_random_uuid(), submission_id uuid not null references public.community_library_submissions(id) on delete cascade,
 author_profile_id uuid not null references public.profiles(id) on delete cascade,
 visibility text not null default 'public' check (visibility in ('public','hr_private')),
 comment text not null check (char_length(trim(comment)) between 1 and 5000), created_at timestamptz not null default now()
);
create index if not exists community_library_submission_comments_submission_idx on public.community_library_submission_comments(submission_id,created_at);
alter table public.community_library_submission_comments enable row level security;
create or replace function public.list_my_community_library_submissions()
returns table(id uuid,item_id uuid,title text,description text,form_fields jsonb,answers jsonb,submitted_at timestamptz,status text,status_updated_at timestamptz)
language sql stable security definer set search_path=public,pg_temp as $$
 select s.id,s.item_id,i.title,i.description,i.form_fields,s.answers,s.submitted_at,s.status,s.status_updated_at
 from public.community_library_submissions s join public.community_library_items i on i.id=s.item_id
 where s.applicant_profile_id=auth.uid() order by s.submitted_at desc; $$;
create or replace function public.list_community_library_responses()
returns table(id uuid,item_id uuid,title text,description text,form_fields jsonb,answers jsonb,applicant_profile_id uuid,applicant_name text,submitted_at timestamptz,status text,status_updated_at timestamptz)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'Sign in to view form responses.'; end if;
 return query select s.id,s.item_id,i.title,i.description,i.form_fields,s.answers,s.applicant_profile_id,coalesce(p.display_name,'Former account'),s.submitted_at,s.status,s.status_updated_at
 from public.community_library_submissions s join public.community_library_items i on i.id=s.item_id left join public.profiles p on p.id=s.applicant_profile_id
 where public.has_permission('forms_documents.manage') or exists(select 1 from public.profile_user_groups pug where pug.profile_id=actor and (pug.user_group_id=any(i.response_viewer_user_group_ids) or pug.user_group_id=any(i.responsible_user_group_ids)))
 order by s.submitted_at desc;
end; $$;
create or replace function public.update_community_library_submission_status(target_submission_id uuid,new_status text)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); item_id_found uuid;
begin
 if actor is null then raise exception 'Sign in to update a response.'; end if;
 if new_status not in ('pending','in_progress','approved','rejected') then raise exception 'Invalid response status.'; end if;
 select i.id into item_id_found from public.community_library_items i join public.community_library_submissions s on s.item_id=i.id where s.id=target_submission_id;
 if item_id_found is null then raise exception 'Form response not found.'; end if;
 if not public.has_permission('forms_documents.manage') and not exists(select 1 from public.community_library_items i join public.profile_user_groups pug on pug.user_group_id=any(i.responsible_user_group_ids) where i.id=item_id_found and pug.profile_id=actor) then raise exception 'You cannot manage this form response.'; end if;
 update public.community_library_submissions set status=new_status,status_updated_at=now(),status_updated_by=actor where id=target_submission_id;
end; $$;
create or replace function public.list_community_library_submission_comments(target_submission_id uuid)
returns table(id uuid,author_profile_id uuid,author_name text,visibility text,comment text,created_at timestamptz)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); applicant uuid; responsible_groups text[]; viewer_groups text[]; reviewer boolean;
begin
 if actor is null then raise exception 'Sign in to view comments.'; end if;
 select s.applicant_profile_id,i.responsible_user_group_ids,i.response_viewer_user_group_ids into applicant,responsible_groups,viewer_groups
 from public.community_library_submissions s join public.community_library_items i on i.id=s.item_id where s.id=target_submission_id;
 if applicant is null then raise exception 'Form response not found.'; end if;
 reviewer:=public.has_permission('forms_documents.manage') or exists(select 1 from public.profile_user_groups pug where pug.profile_id=actor and (pug.user_group_id=any(responsible_groups) or pug.user_group_id=any(viewer_groups)));
 if actor<>applicant and not reviewer then raise exception 'You cannot view this form response.'; end if;
 return query select c.id,c.author_profile_id,coalesce(p.display_name,'Former account'),c.visibility,c.comment,c.created_at
 from public.community_library_submission_comments c left join public.profiles p on p.id=c.author_profile_id
 where c.submission_id=target_submission_id and (c.visibility='public' or reviewer) order by c.created_at;
end; $$;
create or replace function public.add_community_library_submission_comment(target_submission_id uuid,comment_text text,comment_visibility text default 'public')
returns uuid language plpgsql security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid(); applicant uuid; responsible_groups text[]; viewer_groups text[]; reviewer boolean; new_id uuid;
begin
 if actor is null then raise exception 'Sign in to comment.'; end if;
 if char_length(trim(coalesce(comment_text,''))) not between 1 and 5000 then raise exception 'Comments must be between 1 and 5000 characters.'; end if;
 select s.applicant_profile_id,i.responsible_user_group_ids,i.response_viewer_user_group_ids into applicant,responsible_groups,viewer_groups
 from public.community_library_submissions s join public.community_library_items i on i.id=s.item_id where s.id=target_submission_id;
 if applicant is null then raise exception 'Form response not found.'; end if;
 reviewer:=public.has_permission('forms_documents.manage') or exists(select 1 from public.profile_user_groups pug where pug.profile_id=actor and (pug.user_group_id=any(responsible_groups) or pug.user_group_id=any(viewer_groups)));
 if comment_visibility='hr_private' then
  if not public.has_permission('forms_documents.manage') then raise exception 'Only form managers can add private comments.'; end if;
 elsif comment_visibility='public' then
  if actor<>applicant and not reviewer then raise exception 'You cannot comment on this form response.'; end if;
 else raise exception 'Invalid comment visibility.'; end if;
 insert into public.community_library_submission_comments(submission_id,author_profile_id,visibility,comment) values(target_submission_id,actor,comment_visibility,trim(comment_text)) returning id into new_id;
 return new_id;
end; $$;
revoke all on function public.list_my_community_library_submissions() from public,anon; grant execute on function public.list_my_community_library_submissions() to authenticated;
revoke all on function public.list_community_library_responses() from public,anon; grant execute on function public.list_community_library_responses() to authenticated;
revoke all on function public.update_community_library_submission_status(uuid,text) from public,anon; grant execute on function public.update_community_library_submission_status(uuid,text) to authenticated;
revoke all on function public.list_community_library_submission_comments(uuid) from public,anon; grant execute on function public.list_community_library_submission_comments(uuid) to authenticated;
revoke all on function public.add_community_library_submission_comment(uuid,text,text) from public,anon; grant execute on function public.add_community_library_submission_comment(uuid,text,text) to authenticated;