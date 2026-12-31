-- Member editors need service and division choices when editing a profile in HR.
drop policy if exists "Authenticated configuration read" on public.services;
create policy "Authenticated configuration read" on public.services for select to authenticated
using (public.has_permission('configuration.manage') or public.has_permission('members.read') or public.has_permission('members.update') or public.has_permission('hr.view') or public.has_permission('permission.edit') or public.has_permission('usergroup.manage') or public.has_permission('traininggroup.manage'));

drop policy if exists "Authenticated configuration read" on public.divisions;
create policy "Authenticated configuration read" on public.divisions for select to authenticated
using (public.has_permission('configuration.manage') or public.has_permission('members.read') or public.has_permission('members.update') or public.has_permission('hr.view') or public.has_permission('permission.edit') or public.has_permission('usergroup.manage') or public.has_permission('traininggroup.manage'));
