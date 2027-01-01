drop function if exists public.list_community_library_responses();
create function public.list_community_library_responses()
returns table(id uuid,item_id uuid,title text,description text,form_fields jsonb,answers jsonb,applicant_profile_id uuid,applicant_name text,submitted_at timestamptz,status text,status_updated_at timestamptz,can_update_status boolean)
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare actor uuid:=auth.uid();
begin
 if actor is null then raise exception 'Sign in to view form responses.'; end if;
 return query select s.id,s.item_id,i.title,i.description,i.form_fields,s.answers,s.applicant_profile_id,coalesce(p.display_name,'Former account'),s.submitted_at,s.status,s.status_updated_at,
 (public.has_permission('forms_documents.manage') or exists(select 1 from public.profile_user_groups pug where pug.profile_id=actor and pug.user_group_id=any(i.responsible_user_group_ids)))
 from public.community_library_submissions s join public.community_library_items i on i.id=s.item_id left join public.profiles p on p.id=s.applicant_profile_id
 where public.has_permission('forms_documents.manage') or exists(select 1 from public.profile_user_groups pug where pug.profile_id=actor and (pug.user_group_id=any(i.response_viewer_user_group_ids) or pug.user_group_id=any(i.responsible_user_group_ids)))
 order by s.submitted_at desc;
end; $$;
revoke all on function public.list_community_library_responses() from public,anon;
grant execute on function public.list_community_library_responses() to authenticated;