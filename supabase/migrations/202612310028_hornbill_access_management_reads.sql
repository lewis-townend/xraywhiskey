-- Allow authorised access-control managers to load the organisation options used by the permission editor.
drop policy if exists "Authenticated configuration read" on public.services;
create policy "Authenticated configuration read"
on public.services for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('hr.view')
  or public.has_permission('permission.edit')
  or public.has_permission('usergroup.manage')
  or public.has_permission('traininggroup.manage')
);

drop policy if exists "Authenticated configuration read" on public.divisions;
create policy "Authenticated configuration read"
on public.divisions for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('hr.view')
  or public.has_permission('permission.edit')
  or public.has_permission('usergroup.manage')
  or public.has_permission('traininggroup.manage')
);

drop policy if exists "Authenticated configuration read" on public.user_groups;
create policy "Authenticated configuration read"
on public.user_groups for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('permission.edit')
  or public.has_permission('usergroup.manage')
);

drop policy if exists "Authenticated configuration read" on public.training_groups;
create policy "Authenticated configuration read"
on public.training_groups for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('permission.edit')
  or public.has_permission('traininggroup.manage')
);

drop policy if exists "Authenticated configuration read" on public.user_group_permissions;
create policy "Authenticated configuration read"
on public.user_group_permissions for select to authenticated
using (
  public.has_permission('configuration.manage')
  or public.has_permission('members.read')
  or public.has_permission('permission.edit')
  or public.has_permission('usergroup.manage')
);
