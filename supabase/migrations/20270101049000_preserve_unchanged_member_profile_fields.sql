create or replace function public.update_member_profile_admin_internal(target_profile_id uuid, profile_data jsonb)
returns void language plpgsql security definer set search_path to '' as $function$
declare actor_sort integer; target_sort integer; requested_rank uuid; requested_sort integer; group_id text; is_webdev boolean; current_target_rank uuid; is_self boolean; current_training_groups text[]; requested_training_groups text[];
begin
  if not public.has_permission('members.update') then raise exception 'You do not have permission to update member profiles.'; end if;
  select r.sort_id, (r.name = 'Web Developer') into actor_sort, is_webdev from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=(select auth.uid());
  is_self := target_profile_id=(select auth.uid());
  select p.rank_id, coalesce(r.sort_id,99999) into current_target_rank,target_sort from public.profiles p left join public.ranks r on r.id=p.rank_id where p.id=target_profile_id;
  if target_sort is null then raise exception 'Member profile not found.'; end if;
  if actor_sort is null or target_sort<actor_sort then raise exception 'You cannot edit a member who is higher in rank.'; end if;
  if exists(select 1 from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=target_profile_id and r.name='Web Developer') and not is_self then raise exception 'The protected Web Developer profile cannot be edited.'; end if;
  if profile_data ? 'rank_id' and profile_data->>'rank_id' is not null and profile_data->>'rank_id'<>'' then
    requested_rank:=(profile_data->>'rank_id')::uuid; select sort_id into requested_sort from public.ranks where id=requested_rank;
    if requested_sort is null then raise exception 'Selected rank does not exist.'; end if;
    if requested_sort<=actor_sort and requested_rank is distinct from current_target_rank then raise exception 'You cannot promote a member to an equal or higher rank.'; end if;
  end if;
  if profile_data ? 'service_id' and nullif(profile_data->>'service_id','') is not null and not exists(select 1 from public.services where id=profile_data->>'service_id') then raise exception 'Selected service does not exist.'; end if;
  if profile_data ? 'division_id' and nullif(profile_data->>'division_id','') is not null and not exists(select 1 from public.divisions where id=profile_data->>'division_id') then raise exception 'Selected division does not exist.'; end if;
  if profile_data ? 'division_id' and profile_data ? 'service_id' and nullif(profile_data->>'division_id','') is not null and nullif(profile_data->>'service_id','') is not null and not exists(select 1 from public.divisions where id=profile_data->>'division_id' and (service_id is null or service_id=profile_data->>'service_id')) then raise exception 'The selected division does not belong to the selected service.'; end if;
  if profile_data ? 'user_group_ids' then
    for group_id in select jsonb_array_elements_text(coalesce(profile_data->'user_group_ids','[]'::jsonb)) loop
      if not exists(select 1 from public.user_groups where id=group_id) then raise exception 'Unknown user group: %',group_id; end if;
      if not is_webdev and exists(select 1 from public.user_group_permissions ugp join public.permissions perm on perm.id=ugp.permission_id where ugp.user_group_id=group_id and not public.has_permission(perm.permission_key)) then raise exception 'You cannot assign a usergroup containing permissions you do not hold.'; end if;
    end loop;
  end if;
  select coalesce(array_agg(ptg.training_group_id order by ptg.training_group_id),array[]::text[]) into current_training_groups from public.profile_training_groups ptg where ptg.profile_id=target_profile_id;
  select coalesce(array_agg(value order by value),array[]::text[]) into requested_training_groups from jsonb_array_elements_text(coalesce(profile_data->'training_group_ids','[]'::jsonb));
  if profile_data ? 'training_group_ids' and requested_training_groups is distinct from current_training_groups and not(public.has_permission('traininggroup.manage') or public.has_permission('traininggroup.edit')) then raise exception 'Training-group management permission is required to change these assignments.'; end if;
  if profile_data ? 'training_group_ids' then foreach group_id in array requested_training_groups loop if not exists(select 1 from public.training_groups where id=group_id) then raise exception 'Unknown training group: %',group_id; end if; end loop; end if;
  update public.profiles set
    display_name=case when profile_data ? 'display_name' and profile_data->'display_name'<>'null'::jsonb then coalesce(nullif(trim(profile_data->>'display_name'),''),display_name) else display_name end,
    first_name=case when profile_data ? 'first_name' and profile_data->'first_name'<>'null'::jsonb then nullif(trim(profile_data->>'first_name'),'') else first_name end,
    last_name=case when profile_data ? 'last_name' and profile_data->'last_name'<>'null'::jsonb then nullif(trim(profile_data->>'last_name'),'') else last_name end,
    rank_id=case when requested_rank is not null then requested_rank else rank_id end,
    roblox_id=case when profile_data ? 'roblox_id' and profile_data->'roblox_id'<>'null'::jsonb then nullif(trim(profile_data->>'roblox_id'),'') else roblox_id end,
    discord_id=case when profile_data ? 'discord_id' and profile_data->'discord_id'<>'null'::jsonb then nullif(trim(profile_data->>'discord_id'),'') else discord_id end,
    service_id=case when profile_data ? 'service_id' and profile_data->'service_id'<>'null'::jsonb then nullif(profile_data->>'service_id','') else service_id end,
    division_id=case when profile_data ? 'division_id' and profile_data->'division_id'<>'null'::jsonb then nullif(profile_data->>'division_id','') else division_id end,
    civ_score=case when profile_data ? 'civ_score' and profile_data->'civ_score'<>'null'::jsonb then (profile_data->>'civ_score')::integer else civ_score end,
    last_online=case when profile_data ? 'last_online' and profile_data->'last_online'<>'null'::jsonb then nullif(profile_data->>'last_online','')::timestamptz else last_online end
  where id=target_profile_id;
  if profile_data ? 'user_group_ids' then
    delete from public.profile_user_groups where profile_id=target_profile_id;
    for group_id in select jsonb_array_elements_text(coalesce(profile_data->'user_group_ids','[]'::jsonb)) loop insert into public.profile_user_groups(profile_id,user_group_id) values(target_profile_id,group_id); end loop;
  end if;
  if profile_data ? 'training_group_ids' and requested_training_groups is distinct from current_training_groups then
    delete from public.profile_training_groups where profile_id=target_profile_id;
    foreach group_id in array requested_training_groups loop insert into public.profile_training_groups(profile_id,training_group_id) values(target_profile_id,group_id); end loop;
  end if;
end;
$function$;