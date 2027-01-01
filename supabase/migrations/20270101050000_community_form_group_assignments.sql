alter table public.community_library_items add column if not exists responsible_user_group_ids text[] not null default '{}';
create table if not exists public.community_library_form_assignments (
 item_id uuid primary key references public.community_library_items(id) on delete cascade,
 assigned_profile_id uuid not null references public.profiles(id) on delete cascade,
 assigned_at timestamptz not null default now(),
 assigned_by uuid references public.profiles(id) on delete set null
);
alter table public.community_library_form_assignments enable row level security;
drop policy if exists "Members can view relevant form assignments" on public.community_library_form_assignments;
create policy "Members can view relevant form assignments" on public.community_library_form_assignments for select to authenticated using (
 assigned_profile_id = auth.uid() or exists (select 1 from public.community_library_items i join public.profile_user_groups pug on pug.user_group_id = any(i.responsible_user_group_ids) where i.id = item_id and pug.profile_id = auth.uid()) or public.has_permission('forms_documents.manage')
);
drop policy if exists "Managers can manage form assignments" on public.community_library_form_assignments;
create policy "Managers can manage form assignments" on public.community_library_form_assignments for all to authenticated using (public.has_permission('forms_documents.manage')) with check (public.has_permission('forms_documents.manage'));
create or replace function public.list_my_outstanding_forms()
returns table(item_id uuid,title text,description text,assigned_profile_id uuid,assigned_name text,is_assigned_to_me boolean)
language sql stable security definer set search_path=public,pg_temp as $$
 select i.id,i.title,i.description,a.assigned_profile_id,p.display_name,a.assigned_profile_id=auth.uid()
 from public.community_library_items i
 join public.profile_user_groups pug on pug.user_group_id=any(i.responsible_user_group_ids) and pug.profile_id=auth.uid()
 left join public.community_library_form_assignments a on a.item_id=i.id
 left join public.profiles p on p.id=a.assigned_profile_id
 where i.item_type='form' and i.is_published and (a.item_id is null or a.assigned_profile_id=auth.uid())
 and not exists(select 1 from public.community_library_submissions s where s.item_id=i.id and s.applicant_profile_id=auth.uid())
 order by i.title;
$$;
create or replace function public.claim_community_library_form(target_item_id uuid)
returns void language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception 'Sign in is required.'; end if;
 if not exists(select 1 from public.community_library_items i join public.profile_user_groups pug on pug.user_group_id=any(i.responsible_user_group_ids) where i.id=target_item_id and i.item_type='form' and i.is_published and pug.profile_id=auth.uid()) then raise exception 'You are not in a responsible User Group for this form.'; end if;
 insert into public.community_library_form_assignments(item_id,assigned_profile_id,assigned_by) values(target_item_id,auth.uid(),auth.uid()) on conflict(item_id) do nothing;
 if not exists(select 1 from public.community_library_form_assignments where item_id=target_item_id and assigned_profile_id=auth.uid()) then raise exception 'This form has already been assigned to someone else.'; end if;
end; $$;
revoke all on function public.list_my_outstanding_forms() from public,anon; grant execute on function public.list_my_outstanding_forms() to authenticated;
revoke all on function public.claim_community_library_form(uuid) from public,anon; grant execute on function public.claim_community_library_form(uuid) to authenticated;
