drop policy if exists "Members can view accessible library folders" on public.community_library_folders;
create policy "Members can view accessible library folders" on public.community_library_folders for select to authenticated using (
 private.can_access_library_audience(visibility,allowed_rank_ids,allowed_user_group_ids,allowed_training_group_ids,allowed_service_ids)
);
drop function if exists private.can_access_library_audience(text,uuid[],text[],text[]);