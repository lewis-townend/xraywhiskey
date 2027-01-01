-- Permit protected Web Developer and Super Administrator accounts to load the
-- permission catalogue, matching their elevated Hornbill access.
create or replace function public.list_permission_catalog()
returns table(
  id uuid,
  permission_key text,
  description text,
  rank_ids uuid[],
  user_group_ids text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
begin
  if not (
    public.has_permission('permission.edit')
    or public.has_permission('usergroup.manage')
    or exists (
      select 1
      from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid())
        and pap.permission_key in ('web.dev', 'super.admin')
    )
  ) then
    raise exception 'You do not have permission to view permission assignments.';
  end if;

  return query
  select
    p.id,
    p.permission_key,
    p.description,
    coalesce((
      select array_agg(rp.rank_id)
      from public.rank_permissions rp
      where rp.permission_id = p.id
    ), '{}'::uuid[]),
    coalesce((
      select array_agg(ugp.user_group_id)
      from public.user_group_permissions ugp
      where ugp.permission_id = p.id
    ), '{}'::text[])
  from public.permissions p
  order by p.permission_key;
end;
$function$;

revoke all on function public.list_permission_catalog() from public, anon;
grant execute on function public.list_permission_catalog() to authenticated;
notify pgrst, 'reload schema';
