-- Web Developer-only account selector for the protected Super Administrator role.
create or replace function public.list_super_admin_account_options()
returns table (
  profile_id uuid,
  display_name text,
  rank_name text,
  is_super_admin boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.protected_account_permissions pap_guard
    where pap_guard.profile_id = (select auth.uid()) and pap_guard.permission_key = 'web.dev'
  ) then
    raise exception 'Only Web Developer can view protected account assignment options.';
  end if;

  return query
  select p.id,
         coalesce(nullif(p.display_name, ''), 'Unnamed account'),
         coalesce(r.name, 'No rank'),
         exists (
           select 1 from public.protected_account_permissions pap
           where pap.profile_id = p.id and pap.permission_key = 'super.admin'
         )
  from public.profiles p
  left join public.ranks r on r.id = p.rank_id
  order by coalesce(nullif(p.display_name, ''), 'Unnamed account');
end;
$$;

revoke all on function public.list_super_admin_account_options() from public, anon;
grant execute on function public.list_super_admin_account_options() to authenticated;
