-- Allow authorised administrators to link WYRP member profiles to Roblox accounts.
create or replace function public.link_roblox_member(
  target_profile_id uuid,
  target_roblox_user_id text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (public.has_permission('members.update') or public.has_permission('notifications.send')) then
    raise exception 'You do not have permission to link Roblox accounts.';
  end if;

  if target_roblox_user_id !~ '^[0-9]{1,20}$' then
    raise exception 'Enter a valid numeric Roblox UserId.';
  end if;

  if not exists (select 1 from public.profiles where id = target_profile_id) then
    raise exception 'The selected WYRP member could not be found.';
  end if;

  if exists (
    select 1 from public.profiles
    where roblox_id = target_roblox_user_id and id <> target_profile_id
  ) then
    raise exception 'That Roblox UserId is already linked to another WYRP member.';
  end if;

  update public.profiles
  set roblox_id = target_roblox_user_id
  where id = target_profile_id;
end;
$$;

revoke all on function public.link_roblox_member(uuid, text) from public, anon;
grant execute on function public.link_roblox_member(uuid, text) to authenticated;
