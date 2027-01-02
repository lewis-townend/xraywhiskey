-- Restore outstanding form discovery and allow authorised members to assign forms across groups.
create or replace function public.list_my_outstanding_forms()
returns table(item_id uuid, title text, description text, assigned_profile_id uuid, assigned_name text, is_assigned_to_me boolean)
language sql stable security definer set search_path = public, private, pg_temp
as $function$
 select i.id,i.title,i.description,a.assigned_profile_id,p.display_name,a.assigned_profile_id=auth.uid()
 from public.community_library_items i
 left join public.community_library_form_assignments a on a.item_id=i.id
 left join public.profiles p on p.id=a.assigned_profile_id
 where auth.uid() is not null and i.item_type='form' and i.is_published
 and (public.has_permission('web.dev') or public.has_permission('super.admin')
  or exists(select 1 from public.profile_user_groups pug where pug.profile_id=auth.uid() and pug.user_group_id=any(coalesce(i.responsible_user_group_ids,array[]::text[])))
  or (cardinality(coalesce(i.responsible_user_group_ids,array[]::text[]))=0 and private.can_access_library_audience(i.visibility,i.allowed_rank_ids,i.allowed_user_group_ids,i.allowed_training_group_ids,i.allowed_service_ids)))
 and not exists(select 1 from public.community_library_submissions s where s.item_id=i.id and s.applicant_profile_id=auth.uid())
 order by i.title;
$function$;
create or replace function public.list_community_form_assignment_targets(target_item_id uuid)
returns table(profile_id uuid,display_name text) language plpgsql stable security definer set search_path=public,private,pg_temp
as $function$
declare f public.community_library_items%rowtype; elevated boolean; group_member boolean;
begin
 if auth.uid() is null then raise exception 'Sign in is required.'; end if;
 select * into f from public.community_library_items where id=target_item_id and item_type='form' and is_published;
 if not found then raise exception 'This form is unavailable.'; end if;
 elevated:=public.has_permission('web.dev') or public.has_permission('super.admin');
 select exists(select 1 from public.profile_user_groups pug where pug.profile_id=auth.uid() and pug.user_group_id=any(coalesce(f.responsible_user_group_ids,array[]::text[]))) into group_member;
 if not elevated and not group_member and not (cardinality(coalesce(f.responsible_user_group_ids,array[]::text[]))=0 and private.can_access_library_audience(f.visibility,f.allowed_rank_ids,f.allowed_user_group_ids,f.allowed_training_group_ids,f.allowed_service_ids)) then raise exception 'You are not authorised to assign this form.'; end if;
 return query select p.id,p.display_name from public.profiles p order by p.display_name;
end;
$function$;
create or replace function public.assign_community_library_form(target_item_id uuid,target_profile_id uuid)
returns void language plpgsql security definer set search_path=public,private,pg_temp
as $function$
declare f public.community_library_items%rowtype; elevated boolean; group_member boolean;
begin
 if auth.uid() is null then raise exception 'Sign in is required.'; end if;
 select * into f from public.community_library_items where id=target_item_id and item_type='form' and is_published;
 if not found then raise exception 'This form is unavailable.'; end if;
 if not exists(select 1 from public.profiles where id=target_profile_id) then raise exception 'The selected member could not be found.'; end if;
 elevated:=public.has_permission('web.dev') or public.has_permission('super.admin');
 select exists(select 1 from public.profile_user_groups pug where pug.profile_id=auth.uid() and pug.user_group_id=any(coalesce(f.responsible_user_group_ids,array[]::text[]))) into group_member;
 if not elevated and not group_member and not (cardinality(coalesce(f.responsible_user_group_ids,array[]::text[]))=0 and private.can_access_library_audience(f.visibility,f.allowed_rank_ids,f.allowed_user_group_ids,f.allowed_training_group_ids,f.allowed_service_ids)) then raise exception 'You are not authorised to assign this form.'; end if;
 if exists(select 1 from public.community_library_submissions s where s.item_id=target_item_id and s.applicant_profile_id=target_profile_id) then raise exception 'That member has already submitted this form.'; end if;
 insert into public.community_library_form_assignments(item_id,assigned_profile_id,assigned_by) values(target_item_id,target_profile_id,auth.uid())
 on conflict(item_id) do update set assigned_profile_id=excluded.assigned_profile_id,assigned_by=excluded.assigned_by,assigned_at=now();
end;
$function$;
create or replace function public.claim_community_library_form(target_item_id uuid)
returns void language plpgsql security definer set search_path=public,private,pg_temp
as $function$ begin perform public.assign_community_library_form(target_item_id,auth.uid()); end; $function$;
revoke all on function public.list_my_outstanding_forms() from public,anon;
revoke all on function public.list_community_form_assignment_targets(uuid) from public,anon;
revoke all on function public.assign_community_library_form(uuid,uuid) from public,anon;
revoke all on function public.claim_community_library_form(uuid) from public,anon;
grant execute on function public.list_my_outstanding_forms() to authenticated;
grant execute on function public.list_community_form_assignment_targets(uuid) to authenticated;
grant execute on function public.assign_community_library_form(uuid,uuid) to authenticated;
grant execute on function public.claim_community_library_form(uuid) to authenticated;
