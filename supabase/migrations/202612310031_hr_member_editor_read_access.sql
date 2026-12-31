-- Let accounts with member-edit access open profiles in HR without needing the separate members.read permission.
drop policy if exists "Members and admins can view profiles" on public.profiles;
create policy "Members and admins can view profiles" on public.profiles for select to authenticated
using (id=(select auth.uid()) or public.has_permission('members.read') or public.has_permission('members.update') or public.has_permission('configuration.manage') or public.has_permission('hr.view'));

create or replace function public.get_member_profile_admin(target_profile_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare actor_sort integer; target_sort integer; result jsonb;
begin
  if not (public.has_permission('members.read') or public.has_permission('members.update')) then raise exception 'You do not have permission to view member profiles.'; end if;
  select r.sort_id into actor_sort from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=(select auth.uid());
  select coalesce(r.sort_id,99999) into target_sort from public.profiles p left join public.ranks r on r.id=p.rank_id where p.id=target_profile_id;
  if target_sort is null then raise exception 'Member profile not found.'; end if;
  if actor_sort is null or target_sort<actor_sort then raise exception 'You cannot manage a member who is higher in rank.'; end if;
  select jsonb_build_object(
    'id',p.id,'display_name',p.display_name,'first_name',p.first_name,'last_name',p.last_name,
    'email',p.email,'rank_id',p.rank_id,'roblox_id',p.roblox_id,'discord_id',p.discord_id,
    'service_id',p.service_id,'division_id',p.division_id,'last_online',p.last_online,'civ_score',p.civ_score,
    'user_group_ids',coalesce((select jsonb_agg(x.user_group_id) from public.profile_user_groups x where x.profile_id=p.id),'[]'::jsonb),
    'training_group_ids',coalesce((select jsonb_agg(x.training_group_id) from public.profile_training_groups x where x.profile_id=p.id),'[]'::jsonb)
  ) into result from public.profiles p where p.id=target_profile_id;
  return result;
end;
$$;
revoke all on function public.get_member_profile_admin(uuid) from public,anon;
grant execute on function public.get_member_profile_admin(uuid) to authenticated;
