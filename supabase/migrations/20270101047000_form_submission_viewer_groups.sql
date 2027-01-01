alter table public.community_library_items
  add column if not exists response_viewer_user_group_ids text[] not null default '{}';

drop policy if exists "Applicants can view their own library submissions" on public.community_library_submissions;
create policy "Applicants and assigned groups can view library submissions"
on public.community_library_submissions for select to authenticated
using (
  applicant_profile_id = (select auth.uid())
  or public.has_permission('forms_documents.manage')
  or exists (
    select 1
    from public.community_library_items i
    join public.profile_user_groups pug
      on pug.profile_id = (select auth.uid())
     and pug.user_group_id = any(coalesce(i.response_viewer_user_group_ids, '{}'::text[]))
    where i.id = community_library_submissions.item_id
      and i.item_type = 'form'
  )
);
