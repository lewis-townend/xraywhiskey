-- Keep training-group assignments out of the general member editor.
alter function public.update_member_profile_admin(uuid,jsonb) rename to update_member_profile_admin_internal;
revoke all on function public.update_member_profile_admin_internal(uuid,jsonb) from public, anon, authenticated;

create or replace function public.update_member_profile_admin(target_profile_id uuid, profile_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  preserved_profile_data jsonb;
begin
  if not public.has_permission('members.update') then
    raise exception 'You do not have permission to update member profiles.';
  end if;

  preserved_profile_data := coalesce(profile_data, '{}'::jsonb)
    || jsonb_build_object(
      'training_group_ids',
      coalesce(
        (select jsonb_agg(ptg.training_group_id order by ptg.training_group_id)
         from public.profile_training_groups ptg
         where ptg.profile_id = target_profile_id),
        '[]'::jsonb
      )
    );

  perform public.update_member_profile_admin_internal(target_profile_id, preserved_profile_data);
end;
$$;

create or replace function public.update_member_profile_hr(target_profile_id uuid, profile_data jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.has_permission('hr.view') then
    raise exception 'HR workspace access is required to edit training groups.';
  end if;
  if not public.has_permission('members.update') then
    raise exception 'You do not have permission to update member profiles.';
  end if;

  perform public.update_member_profile_admin_internal(target_profile_id, profile_data);
end;
$$;

revoke all on function public.update_member_profile_admin(uuid,jsonb) from public, anon;
revoke all on function public.update_member_profile_hr(uuid,jsonb) from public, anon;
grant execute on function public.update_member_profile_admin(uuid,jsonb) to authenticated;
grant execute on function public.update_member_profile_hr(uuid,jsonb) to authenticated;
