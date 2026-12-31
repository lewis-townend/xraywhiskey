-- Let HR member editors load the organisation pick-lists they are authorised to use.
drop policy if exists "Authenticated configuration read" on public.user_groups;
create policy "Authenticated configuration read" on public.user_groups for select to authenticated
using (public.has_permission('configuration.manage') or public.has_permission('members.read') or public.has_permission('permission.edit') or public.has_permission('usergroup.manage') or public.has_permission('members.update') or public.has_permission('hr.view'));

drop policy if exists "Authenticated configuration read" on public.training_groups;
create policy "Authenticated configuration read" on public.training_groups for select to authenticated
using (public.has_permission('configuration.manage') or public.has_permission('members.read') or public.has_permission('permission.edit') or public.has_permission('traininggroup.manage') or public.has_permission('members.update') or public.has_permission('hr.view'));
