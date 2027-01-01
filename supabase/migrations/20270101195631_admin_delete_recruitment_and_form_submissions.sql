create or replace function public.delete_recruitment_application(target_application_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  deleted_id uuid;
begin
  if actor is null then
    raise exception 'Sign in before deleting an application.';
  end if;

  if not (
    public.has_permission('cot.reviewer')
    or public.has_permission('hr.reviewer')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    raise exception 'You do not have permission to delete recruitment applications.';
  end if;

  delete from public.recruitment_applications a
  where a.id = target_application_id
  returning a.id into deleted_id;

  if deleted_id is null then
    raise exception 'The application could not be found or has already been deleted.';
  end if;
end;
$$;

create or replace function public.delete_community_library_submission(target_submission_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  deleted_id uuid;
begin
  if actor is null then
    raise exception 'Sign in before deleting a form submission.';
  end if;

  if not (
    public.has_permission('forms_documents.manage')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    raise exception 'You do not have permission to delete form submissions.';
  end if;

  delete from public.community_library_submissions s
  where s.id = target_submission_id
  returning s.id into deleted_id;

  if deleted_id is null then
    raise exception 'The form submission could not be found or has already been deleted.';
  end if;
end;
$$;

revoke all on function public.delete_recruitment_application(uuid) from public, anon;
revoke all on function public.delete_community_library_submission(uuid) from public, anon;
grant execute on function public.delete_recruitment_application(uuid) to authenticated;
grant execute on function public.delete_community_library_submission(uuid) to authenticated;
