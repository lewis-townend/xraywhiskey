-- Allow permissions to be selected as part of user-group creation.
-- The group and its permission assignments are written atomically in this RPC.

drop function if exists public.create_hornbill_organisation_record(text, text, text, text);

create function public.create_hornbill_organisation_record(
  p_entity text,
  p_name text,
  p_abbreviation text,
  p_service_id text default null,
  p_permission_keys text[] default '{}'::text[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_allowed boolean;
  v_id text;
  v_name text := btrim(coalesce(p_name, ''));
  v_abbreviation text := upper(btrim(coalesce(p_abbreviation, '')));
  v_permission_keys text[] := coalesce(p_permission_keys, '{}'::text[]);
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication required.';
  end if;

  select
    public.has_permission('hornbill.access')
    or exists (
      select 1 from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid())
        and pap.permission_key in ('web.dev', 'super.admin')
    )
  into v_allowed;
  if not coalesce(v_allowed, false) then
    raise exception 'Hornbill access is required.';
  end if;

  if v_name = '' or length(v_name) > 100 then
    raise exception 'Enter a name between 1 and 100 characters.';
  end if;
  if v_abbreviation = '' or length(v_abbreviation) > 16 then
    raise exception 'Enter an abbreviation between 1 and 16 characters.';
  end if;

  if p_entity in ('services', 'divisions') then
    if not (
      public.has_permission('configuration.manage')
      or exists (
        select 1 from public.protected_account_permissions pap
        where pap.profile_id = (select auth.uid())
          and pap.permission_key in ('web.dev', 'super.admin')
      )
    ) then
      raise exception 'Community configuration permission is required.';
    end if;
  elsif p_entity = 'user_groups' then
    if not (
      public.has_permission('usergroup.manage')
      or public.has_permission('usergroup.create')
      or exists (
        select 1 from public.protected_account_permissions pap
        where pap.profile_id = (select auth.uid())
          and pap.permission_key in ('web.dev', 'super.admin')
      )
    ) then
      raise exception 'User-group management permission is required.';
    end if;

    if cardinality(v_permission_keys) > 0 and not (
      public.has_permission('usergroup.manage')
      or public.has_permission('permission.edit')
      or exists (
        select 1 from public.protected_account_permissions pap
        where pap.profile_id = (select auth.uid())
          and pap.permission_key in ('web.dev', 'super.admin')
      )
    ) then
      raise exception 'You need user-group management permission to assign permissions.';
    end if;

    if exists (
      select 1
      from unnest(v_permission_keys) as selected(permission_key)
      left join public.permissions p on p.permission_key = selected.permission_key
      where p.id is null
    ) then
      raise exception 'One or more selected permissions do not exist.';
    end if;
  elsif p_entity = 'training_groups' then
    if not (
      public.has_permission('traininggroup.manage')
      or exists (
        select 1 from public.protected_account_permissions pap
        where pap.profile_id = (select auth.uid())
          and pap.permission_key in ('web.dev', 'super.admin')
      )
    ) then
      raise exception 'Training-group management permission is required.';
    end if;
  else
    raise exception 'Unsupported organisation record type.';
  end if;

  if p_entity = 'divisions'
    and (p_service_id is null or not exists (
      select 1 from public.services s where s.id = p_service_id
    ))
  then
    raise exception 'Choose a valid parent service for this division.';
  end if;

  v_id := left(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), 55);
  v_id := trim(both '-' from v_id) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 12);

  if p_entity = 'services' then
    insert into public.services(id, name, abbreviation)
    values (v_id, v_name, v_abbreviation);
  elsif p_entity = 'divisions' then
    insert into public.divisions(id, name, abbreviation, service_id)
    values (v_id, v_name, v_abbreviation, p_service_id);
  elsif p_entity = 'user_groups' then
    insert into public.user_groups(id, name, abbreviation)
    values (v_id, v_name, v_abbreviation);

    insert into public.user_group_permissions(user_group_id, permission_id)
    select v_id, p.id
    from public.permissions p
    where p.permission_key = any(v_permission_keys)
    on conflict do nothing;

    insert into public.permission_audit_log(actor_profile_id, action, permission_key, details)
    select
      (select auth.uid()),
      'group_permission_assigned',
      p.permission_key,
      jsonb_build_object('user_group_id', v_id, 'source', 'group_creation')
    from public.permissions p
    where p.permission_key = any(v_permission_keys);
  else
    insert into public.training_groups(id, name, abbreviation)
    values (v_id, v_name, v_abbreviation);
  end if;

  return jsonb_build_object(
    'id', v_id,
    'entity', p_entity,
    'name', v_name,
    'abbreviation', v_abbreviation,
    'permission_keys', case when p_entity = 'user_groups' then to_jsonb(v_permission_keys) else '[]'::jsonb end
  );
end;
$function$;

revoke all on function public.create_hornbill_organisation_record(text, text, text, text, text[]) from public, anon;
grant execute on function public.create_hornbill_organisation_record(text, text, text, text, text[]) to authenticated;

notify pgrst, 'reload schema';
