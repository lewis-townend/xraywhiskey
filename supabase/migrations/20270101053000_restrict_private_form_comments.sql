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
 where c.submission_id=target_submission_id and (c.visibility='public' or public.has_permission('forms_documents.manage')) order by c.created_at;
end; $$;
revoke all on function public.list_community_library_submission_comments(uuid) from public,anon;
grant execute on function public.list_community_library_submission_comments(uuid) to authenticated;