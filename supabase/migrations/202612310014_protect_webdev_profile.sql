-- Apply the protected Web Developer profile immutability guard to databases
-- where migration 012 has already been applied.
create or replace function public.prevent_protected_account_profile_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.protected_account_permissions pap
    where pap.profile_id = old.id
      and pap.permission_key = 'web.dev'
  ) then
    raise exception 'The protected Web Developer account profile cannot be modified or removed.';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
