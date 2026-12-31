-- Require an interview schedule before HR advances an application to interview.
create or replace function public.move_recruitment_application(application_id uuid, new_stage text, transition_note text default '')
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  current_stage text;
  interview_is_scheduled boolean := false;
  allowed boolean := false;
begin
  if actor is null then raise exception 'Sign in to review applications.'; end if;

  select a.stage, (a.interview_at is not null)
    into current_stage, interview_is_scheduled
  from public.recruitment_applications a
  where a.id = $1
  for update;

  if current_stage is null then raise exception 'Application not found.'; end if;

  if current_stage = 'submitted' and new_stage in ('cot_review','rejected') then
    allowed := public.has_permission('cot.reviewer');
  elsif current_stage = 'cot_review' and new_stage in ('hr_review','rejected') then
    allowed := public.has_permission('cot.reviewer');
  elsif current_stage = 'hr_review' and new_stage in ('interview','rejected') then
    allowed := public.has_permission('hr.reviewer');
  elsif current_stage = 'interview' and new_stage in ('accepted','rejected') then
    allowed := public.has_permission('hr.reviewer');
  end if;

  if not allowed then
    raise exception 'You are not authorised to make this application stage transition.';
  end if;

  if current_stage = 'hr_review' and new_stage = 'interview' and not interview_is_scheduled then
    raise exception 'Schedule the interview before moving this application to the interview stage.';
  end if;

  update public.recruitment_applications
  set stage = new_stage,
      updated_at = now(),
      closed_at = case when new_stage in ('accepted','rejected') then now() else null end
  where id = $1;

  insert into public.recruitment_application_history(
    application_id, actor_profile_id, from_stage, to_stage, note
  )
  values ($1, actor, current_stage, new_stage, trim(coalesce(transition_note, '')));
end;
$$;

revoke all on function public.move_recruitment_application(uuid,text,text) from public, anon;
grant execute on function public.move_recruitment_application(uuid,text,text) to authenticated;
