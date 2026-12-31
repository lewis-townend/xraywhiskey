-- Hornbill administration workspace access and organisation overview.
insert into public.permissions (permission_key, description)
values ('hornbill.access', 'Access the Hornbill administration workspace')
on conflict (permission_key) do update set description = excluded.description;

create or replace function public.get_hornbill_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
  v_allowed boolean;
  v_result jsonb;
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

  select jsonb_build_object(
    'member_count', (select count(*) from public.profiles),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'name', s.name, 'abbreviation', s.abbreviation,
        'member_count', (select count(*) from public.profiles p where p.service_id = s.id)
      ) order by s.name)
      from public.services s
    ), '[]'::jsonb),
    'divisions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', d.id, 'name', d.name, 'abbreviation', d.abbreviation,
        'service_id', d.service_id, 'service_name', s.name,
        'member_count', (select count(*) from public.profiles p where p.division_id = d.id)
      ) order by s.name nulls last, d.name)
      from public.divisions d left join public.services s on s.id = d.service_id
    ), '[]'::jsonb),
    'user_groups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'abbreviation', g.abbreviation,
        'member_count', (select count(*) from public.profile_user_groups pg where pg.user_group_id = g.id)
      ) order by g.name)
      from public.user_groups g
    ), '[]'::jsonb),
    'training_groups', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'abbreviation', g.abbreviation,
        'member_count', (select count(*) from public.profile_training_groups pg where pg.training_group_id = g.id)
      ) order by g.name)
      from public.training_groups g
    ), '[]'::jsonb),
    'ranks', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'name', r.name,
        'member_count', (select count(*) from public.profiles p where p.rank_id = r.id)
      ) order by r.sort_id, r.name)
      from public.ranks r
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$function$;

create or replace function public.create_hornbill_organisation_record(
  p_entity text,
  p_name text,
  p_abbreviation text,
  p_service_id text default null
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
begin
  if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
  select
    public.has_permission('hornbill.access')
    or exists (
      select 1 from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid())
        and pap.permission_key in ('web.dev', 'super.admin')
    )
  into v_allowed;
  if not coalesce(v_allowed, false) then raise exception 'Hornbill access is required.'; end if;

  if v_name = '' or length(v_name) > 100 then raise exception 'Enter a name between 1 and 100 characters.'; end if;
  if v_abbreviation = '' or length(v_abbreviation) > 16 then raise exception 'Enter an abbreviation between 1 and 16 characters.'; end if;

  if p_entity in ('services', 'divisions') then
    if not (public.has_permission('configuration.manage') or exists (
      select 1 from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid()) and pap.permission_key in ('web.dev', 'super.admin')
    )) then raise exception 'Community configuration permission is required.'; end if;
  elsif p_entity = 'user_groups' then
    if not (public.has_permission('usergroup.manage') or public.has_permission('usergroup.create') or exists (
      select 1 from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid()) and pap.permission_key in ('web.dev', 'super.admin')
    )) then raise exception 'User-group management permission is required.'; end if;
  elsif p_entity = 'training_groups' then
    if not (public.has_permission('traininggroup.manage') or exists (
      select 1 from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid()) and pap.permission_key in ('web.dev', 'super.admin')
    )) then raise exception 'Training-group management permission is required.'; end if;
  else
    raise exception 'Unsupported organisation record type.';
  end if;

  if p_entity = 'divisions' and (p_service_id is null or not exists (select 1 from public.services s where s.id = p_service_id)) then
    raise exception 'Choose a valid parent service for this division.';
  end if;

  v_id := left(regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g'), 55);
  v_id := trim(both '-' from v_id) || '-' || left(replace(gen_random_uuid()::text, '-', ''), 12);

  if p_entity = 'services' then
    insert into public.services(id, name, abbreviation) values (v_id, v_name, v_abbreviation);
  elsif p_entity = 'divisions' then
    insert into public.divisions(id, name, abbreviation, service_id) values (v_id, v_name, v_abbreviation, p_service_id);
  elsif p_entity = 'user_groups' then
    insert into public.user_groups(id, name, abbreviation) values (v_id, v_name, v_abbreviation);
  else
    insert into public.training_groups(id, name, abbreviation) values (v_id, v_name, v_abbreviation);
  end if;

  return jsonb_build_object('id', v_id, 'entity', p_entity, 'name', v_name, 'abbreviation', v_abbreviation);
end;
$function$;

revoke all on function public.get_hornbill_overview() from public, anon;
revoke all on function public.create_hornbill_organisation_record(text, text, text, text) from public, anon;
grant execute on function public.get_hornbill_overview() to authenticated;
grant execute on function public.create_hornbill_organisation_record(text, text, text, text) to authenticated;
