alter table public.community_library_folders add column if not exists allowed_service_ids text[] not null default '{}';
alter table public.community_library_items add column if not exists allowed_service_ids text[] not null default '{}';
create or replace function private.can_access_library_audience(p_visibility text,p_rank_ids uuid[],p_user_group_ids text[],p_training_group_ids text[],p_service_ids text[] default '{}'::text[])
returns boolean language sql stable security definer set search_path=''
as $function$
 select (select auth.uid()) is not null
 and exists(select 1 from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=(select auth.uid()) and r.name <> 'Non Member')
 and (public.has_permission('forms_documents.manage') or p_visibility='community' or (p_visibility='restricted' and (
 exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.rank_id=any(coalesce(p_rank_ids,'{}'::uuid[])))
 or exists(select 1 from public.profile_user_groups g where g.profile_id=(select auth.uid()) and g.user_group_id=any(coalesce(p_user_group_ids,'{}'::text[])))
 or exists(select 1 from public.profile_training_groups g where g.profile_id=(select auth.uid()) and g.training_group_id=any(coalesce(p_training_group_ids,'{}'::text[])))
 or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.service_id=any(coalesce(p_service_ids,'{}'::text[])))
 )));
$function$;
create or replace function private.can_access_library_folder(p_folder_id uuid)
returns boolean language sql stable security definer set search_path=''
as $function$ select p_folder_id is null or exists(select 1 from public.community_library_folders f where f.id=p_folder_id and private.can_access_library_audience(f.visibility,f.allowed_rank_ids,f.allowed_user_group_ids,f.allowed_training_group_ids,f.allowed_service_ids)); $function$;
create or replace function private.can_access_library_item(p_item_id uuid)
returns boolean language sql stable security definer set search_path=''
as $function$ select exists(select 1 from public.community_library_items i where i.id=p_item_id and i.is_published and private.can_access_library_audience(i.visibility,i.allowed_rank_ids,i.allowed_user_group_ids,i.allowed_training_group_ids,i.allowed_service_ids) and private.can_access_library_folder(i.folder_id)); $function$;
revoke all on function private.can_access_library_audience(text,uuid[],text[],text[],text[]) from public,anon;
grant execute on function private.can_access_library_audience(text,uuid[],text[],text[],text[]) to authenticated;