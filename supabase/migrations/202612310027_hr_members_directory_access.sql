-- Allow the HR directory permission to read the member directory and organisation labels.
drop policy if exists "Members and admins can view profiles" on public.profiles;
create policy "Members and admins can view profiles"
on public.profiles for select to authenticated
using (
  id = (select auth.uid())
  or public.has_permission('members.read')
  or public.has_permission('configuration.manage')
  or public.has_permission('hr.view')
);

drop policy if exists "Authenticated configuration read" on public.services;
create policy "Authenticated configuration read"
on public.services for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('hr.view')
);

drop policy if exists "Authenticated configuration read" on public.divisions;
create policy "Authenticated configuration read"
on public.divisions for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('hr.view')
);
