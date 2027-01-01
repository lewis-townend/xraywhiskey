-- Allow members to read only the group assignments and recruitment records belonging to themselves.
create policy "Members can view own user group assignments"
on public.profile_user_groups
for select to authenticated
using (profile_id = (select auth.uid()));

create policy "Members can view own training group assignments"
on public.profile_training_groups
for select to authenticated
using (profile_id = (select auth.uid()));

create policy "Members can view own assigned user groups"
on public.user_groups
for select to authenticated
using (exists (
  select 1 from public.profile_user_groups p
  where p.user_group_id = user_groups.id
    and p.profile_id = (select auth.uid())
));

create policy "Members can view own assigned training groups"
on public.training_groups
for select to authenticated
using (exists (
  select 1 from public.profile_training_groups p
  where p.training_group_id = training_groups.id
    and p.profile_id = (select auth.uid())
));

create policy "Members can view own recruitment applications"
on public.recruitment_applications
for select to authenticated
using (applicant_profile_id = (select auth.uid()));

create policy "Members can view own service"
on public.services
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.service_id = services.id and p.id = (select auth.uid())
));

create policy "Members can view own division"
on public.divisions
for select to authenticated
using (exists (
  select 1 from public.profiles p
  where p.division_id = divisions.id and p.id = (select auth.uid())
));