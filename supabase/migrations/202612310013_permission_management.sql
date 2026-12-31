-- Permission catalogue administration, rank/group assignment and audit history.

create or replace function public.list_permission_catalog()
returns table (
  id uuid,
  permission_key text,
  description text,
  rank_ids uuid[],
  user_group_ids text[]
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not (public.has_permission('permission.edit') or public.has_permission('usergroup.manage')) then
    raise exception 'You do not have permission to view permission assignments.';
  end if;
  return query
  select p.id, p.permission_key, p.description,
    coalesce((select array_agg(rp.rank_id) from public.rank_permissions rp where rp.permission_id=p.id), '{}'::uuid[]),
    coalesce((select array_agg(ugp.user_group_id) from public.user_group_permissions ugp where ugp.permission_id=p.id), '{}'::text[])
  from public.permissions p
  order by p.permission_key;
end;
$$;

create or replace function public.save_permission_definition(
  target_permission_id uuid,
  new_permission_key text,
  new_description text
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare result_id uuid; actor uuid := (select auth.uid());
begin
  if not exists (select 1 from public.protected_account_permissions where profile_id=actor and permission_key='web.dev') then
    raise exception 'Only Web Developer can create or edit permission definitions.';
  end if;
  if new_permission_key !~ '^[a-z][a-z0-9]*(\.[a-z0-9]+)+$' then
    raise exception 'Use a lowercase permission key such as fleet.manage.';
  end if;
  if new_permission_key in ('web.dev','super.admin') then
    raise exception 'Protected account permissions cannot be created or edited here.';
  end if;
  if length(trim(coalesce(new_description,''))) < 3 then
    raise exception 'Enter a description of at least three characters.';
  end if;
  if target_permission_id is null then
    insert into public.permissions(permission_key,description)
    values (new_permission_key,trim(new_description)) returning id into result_id;
    insert into public.permission_audit_log(actor_profile_id,action,permission_key,details)
    values(actor,'permission_created',new_permission_key,jsonb_build_object('description',trim(new_description)));
  else
    update public.permissions set permission_key=new_permission_key, description=trim(new_description)
    where id=target_permission_id returning id into result_id;
    if result_id is null then raise exception 'Permission not found.'; end if;
    insert into public.permission_audit_log(actor_profile_id,action,permission_key,details)
    values(actor,'permission_updated',new_permission_key,jsonb_build_object('permission_id',target_permission_id,'description',trim(new_description)));
  end if;
  return result_id;
end;
$$;

create or replace function public.delete_permission_definition(target_permission_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare old_key text; actor uuid := (select auth.uid());
begin
  if not exists (select 1 from public.protected_account_permissions where profile_id=actor and permission_key='web.dev') then
    raise exception 'Only Web Developer can delete permission definitions.';
  end if;
  select permission_key into old_key from public.permissions where id=target_permission_id;
  if old_key is null then raise exception 'Permission not found.'; end if;
  if old_key in ('web.dev','super.admin') then raise exception 'Protected permissions cannot be deleted.'; end if;
  delete from public.rank_permissions where permission_id=target_permission_id;
  delete from public.user_group_permissions where permission_id=target_permission_id;
  delete from public.permissions where id=target_permission_id;
  insert into public.permission_audit_log(actor_profile_id,action,permission_key,details)
  values(actor,'permission_deleted',old_key,jsonb_build_object('permission_id',target_permission_id));
end;
$$;

create or replace function public.set_permission_rank_assignments(target_permission_id uuid, target_rank_ids uuid[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); rank_id uuid;
begin
  if not (public.has_permission('permission.edit') or public.has_permission('usergroup.manage')) then
    raise exception 'You do not have permission to assign permissions.';
  end if;
  if not exists(select 1 from public.permissions where id=target_permission_id) then raise exception 'Permission not found.'; end if;
  if exists(select 1 from unnest(coalesce(target_rank_ids,'{}'::uuid[])) x where not exists(select 1 from public.ranks r where r.id=x)) then
    raise exception 'One or more selected ranks do not exist.';
  end if;
  delete from public.rank_permissions where permission_id=target_permission_id;
  foreach rank_id in array coalesce(target_rank_ids,'{}'::uuid[]) loop
    insert into public.rank_permissions(rank_id,permission_id) values(rank_id,target_permission_id) on conflict do nothing;
  end loop;
  insert into public.permission_audit_log(actor_profile_id,action,permission_key,details)
  select actor,'rank_permission_assignments_changed',p.permission_key,jsonb_build_object('rank_ids',to_jsonb(coalesce(target_rank_ids,'{}'::uuid[])))
  from public.permissions p where p.id=target_permission_id;
end;
$$;

create or replace function public.set_permission_group_assignments(target_permission_id uuid, target_group_ids text[])
returns void
language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); group_id text;
begin
  if not (public.has_permission('permission.edit') or public.has_permission('usergroup.manage')) then
    raise exception 'You do not have permission to assign permissions.';
  end if;
  if not exists(select 1 from public.permissions where id=target_permission_id) then raise exception 'Permission not found.'; end if;
  foreach group_id in array coalesce(target_group_ids,'{}'::text[]) loop
    if not exists(select 1 from public.user_groups where id=group_id) then raise exception 'One or more selected user groups do not exist.'; end if;
  end loop;
  delete from public.user_group_permissions where permission_id=target_permission_id;
  foreach group_id in array coalesce(target_group_ids,'{}'::text[]) loop
    insert into public.user_group_permissions(user_group_id,permission_id) values(group_id,target_permission_id) on conflict do nothing;
  end loop;
  insert into public.permission_audit_log(actor_profile_id,action,permission_key,details)
  select actor,'group_permission_assignments_changed',p.permission_key,jsonb_build_object('user_group_ids',to_jsonb(coalesce(target_group_ids,'{}'::text[])))
  from public.permissions p where p.id=target_permission_id;
end;
$$;

create or replace function public.list_permission_audit_log()
returns table(id uuid, actor_name text, action text, permission_key text, details jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.has_permission('permission.edit') then raise exception 'You do not have permission to view permission audit history.'; end if;
  return query
  select l.id, coalesce(p.display_name,'Former account'), l.action, l.permission_key, l.details, l.created_at
  from public.permission_audit_log l left join public.profiles p on p.id=l.actor_profile_id
  order by l.created_at desc limit 200;
end;
$$;

revoke all on function public.list_permission_catalog() from public,anon;
revoke all on function public.save_permission_definition(uuid,text,text) from public,anon;
revoke all on function public.delete_permission_definition(uuid) from public,anon;
revoke all on function public.set_permission_rank_assignments(uuid,uuid[]) from public,anon;
revoke all on function public.set_permission_group_assignments(uuid,text[]) from public,anon;
revoke all on function public.list_permission_audit_log() from public,anon;
grant execute on function public.list_permission_catalog() to authenticated;
grant execute on function public.save_permission_definition(uuid,text,text) to authenticated;
grant execute on function public.delete_permission_definition(uuid) to authenticated;
grant execute on function public.set_permission_rank_assignments(uuid,uuid[]) to authenticated;
grant execute on function public.set_permission_group_assignments(uuid,text[]) to authenticated;
grant execute on function public.list_permission_audit_log() to authenticated;
