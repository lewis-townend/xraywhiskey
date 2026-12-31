-- Permit administrators to edit members at the same rank, including their own profile,
-- without permitting rank promotions to an equal or higher level.

create or replace function public.get_member_profile_admin(target_profile_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare actor_sort integer; target_sort integer; result jsonb;
begin
  if not public.has_permission('members.read') then
    raise exception 'You do not have permission to view member profiles.';
  end if;
  select r.sort_id into actor_sort
  from public.profiles p join public.ranks r on r.id=p.rank_id
  where p.id=(select auth.uid());
  select coalesce(r.sort_id,99999) into target_sort
  from public.profiles p left join public.ranks r on r.id=p.rank_id
  where p.id=target_profile_id;
  if target_sort is null then raise exception 'Member profile not found.'; end if;
  if actor_sort is null or target_sort < actor_sort then
    raise exception 'You cannot manage a member who is higher in rank.';
  end if;
  select jsonb_build_object(
    'id',p.id,'display_name',p.display_name,'first_name',p.first_name,'last_name',p.last_name,
    'email',p.email,'rank_id',p.rank_id,'roblox_id',p.roblox_id,'discord_id',p.discord_id,
    'service_id',p.service_id,'division_id',p.division_id,'last_online',p.last_online,
    'civ_score',p.civ_score,
    'user_group_ids',coalesce((select jsonb_agg(x.user_group_id) from public.profile_user_groups x where x.profile_id=p.id),'[]'::jsonb),
    'training_group_ids',coalesce((select jsonb_agg(x.training_group_id) from public.profile_training_groups x where x.profile_id=p.id),'[]'::jsonb)
  ) into result from public.profiles p where p.id=target_profile_id;
  return result;
end;
$$;

-- Let authorised administrators assign usergroups to subordinate members,
-- while preventing them from granting permissions they do not themselves hold.
-- Permissions remain attached exclusively to ranks and usergroups.

create or replace function public.update_member_profile_admin(target_profile_id uuid, profile_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor_sort integer;
  target_sort integer;
  requested_rank uuid;
  requested_sort integer;
  group_id text;
  is_webdev boolean;
  current_target_rank uuid;
  is_self boolean;
begin
  if not public.has_permission('members.update') then
    raise exception 'You do not have permission to update member profiles.';
  end if;

  select r.sort_id, (r.name = 'Web Developer')
    into actor_sort, is_webdev
  from public.profiles p
  join public.ranks r on r.id = p.rank_id
  where p.id = (select auth.uid());

  is_self := target_profile_id = (select auth.uid());

  select p.rank_id, coalesce(r.sort_id, 99999)
    into current_target_rank, target_sort
  from public.profiles p
  left join public.ranks r on r.id = p.rank_id
  where p.id = target_profile_id;

  if target_sort is null then
    raise exception 'Member profile not found.';
  end if;
  if actor_sort is null or target_sort < actor_sort then
    raise exception 'You cannot edit a member who is higher in rank.';
  end if;
  if exists (
    select 1
    from public.profiles p
    join public.ranks r on r.id = p.rank_id
    where p.id = target_profile_id and r.name = 'Web Developer'
  ) and not is_self then
    raise exception 'The protected Web Developer profile cannot be edited.';
  end if;

  requested_rank := nullif(profile_data->>'rank_id', '')::uuid;
  if requested_rank is not null then
    select sort_id into requested_sort
    from public.ranks where id = requested_rank;
    if requested_sort is null then
      raise exception 'Selected rank does not exist.';
    end if;
    if requested_sort <= actor_sort and requested_rank is distinct from current_target_rank then
      raise exception 'You cannot promote a member to an equal or higher rank.';
    end if;
  end if;

  if nullif(profile_data->>'service_id', '') is not null
     and not exists (
       select 1 from public.services
       where id = profile_data->>'service_id'
     ) then
    raise exception 'Selected service does not exist.';
  end if;

  if nullif(profile_data->>'division_id', '') is not null
     and not exists (
       select 1 from public.divisions
       where id = profile_data->>'division_id'
     ) then
    raise exception 'Selected division does not exist.';
  end if;

  if nullif(profile_data->>'division_id', '') is not null
     and nullif(profile_data->>'service_id', '') is not null
     and not exists (
       select 1 from public.divisions
       where id = profile_data->>'division_id'
         and (service_id is null or service_id = profile_data->>'service_id')
     ) then
    raise exception 'The selected division does not belong to the selected service.';
  end if;

  -- Validate all requested groups before changing membership. An admin may
  -- grant only permissions that the admin already possesses. Web Developer
  -- retains the ability to assign any configured usergroup.
  for group_id in
    select jsonb_array_elements_text(
      coalesce(profile_data->'user_group_ids', '[]'::jsonb)
    )
  loop
    if not exists (
      select 1 from public.user_groups where id = group_id
    ) then
      raise exception 'Unknown user group: %', group_id;
    end if;

    if not is_webdev and exists (
      select 1
      from public.user_group_permissions ugp
      join public.permissions perm on perm.id = ugp.permission_id
      where ugp.user_group_id = group_id
        and not public.has_permission(perm.permission_key)
    ) then
      raise exception 'You cannot assign a usergroup containing permissions you do not hold.';
    end if;
  end loop;

  update public.profiles set
    display_name = coalesce(nullif(trim(profile_data->>'display_name'), ''), display_name),
    first_name = nullif(trim(coalesce(profile_data->>'first_name', '')), ''),
    last_name = nullif(trim(coalesce(profile_data->>'last_name', '')), ''),
    rank_id = requested_rank,
    roblox_id = nullif(trim(coalesce(profile_data->>'roblox_id', '')), ''),
    discord_id = nullif(trim(coalesce(profile_data->>'discord_id', '')), ''),
    service_id = nullif(profile_data->>'service_id', ''),
    division_id = nullif(profile_data->>'division_id', ''),
    civ_score = coalesce((profile_data->>'civ_score')::integer, 0),
    last_online = nullif(profile_data->>'last_online', '')::timestamptz
  where id = target_profile_id;

  delete from public.profile_user_groups where profile_id = target_profile_id;
  for group_id in
    select jsonb_array_elements_text(
      coalesce(profile_data->'user_group_ids', '[]'::jsonb)
    )
  loop
    insert into public.profile_user_groups(profile_id, user_group_id)
    values (target_profile_id, group_id);
  end loop;

  delete from public.profile_training_groups where profile_id = target_profile_id;
  for group_id in
    select jsonb_array_elements_text(
      coalesce(profile_data->'training_group_ids', '[]'::jsonb)
    )
  loop
    if not exists (
      select 1 from public.training_groups where id = group_id
    ) then
      raise exception 'Unknown training group: %', group_id;
    end if;
    insert into public.profile_training_groups(profile_id, training_group_id)
    values (target_profile_id, group_id);
  end loop;
end;
$$;

revoke all on function public.update_member_profile_admin(uuid, jsonb) from public, anon;
grant execute on function public.update_member_profile_admin(uuid, jsonb) to authenticated;
