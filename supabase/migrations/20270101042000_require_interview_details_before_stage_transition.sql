create or replace function public.schedule_recruitment_interview(
  target_application_id uuid,
  scheduled_at timestamptz,
  meeting_location text default '',
  applicant_instructions text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_stage text;
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in to schedule interviews.';
  end if;
  if not (
    public.has_permission('hr.reviewer')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    raise exception 'Only HR reviewers can schedule interviews.';
  end if;
  if scheduled_at is null or scheduled_at <= now() then
    raise exception 'Choose an interview date and time in the future.';
  end if;
  if char_length(trim(coalesce(meeting_location, ''))) < 1
     or char_length(coalesce(meeting_location, '')) > 500
     or char_length(coalesce(applicant_instructions, '')) > 3000 then
    raise exception 'Enter an interview location or meeting method (maximum 500 characters).';
  end if;
  select a.stage into current_stage
  from public.recruitment_applications a
  where a.id = target_application_id
  for update;
  if current_stage is null then
    raise exception 'Application not found.';
  end if;
  if current_stage not in ('assessment', 'interview') then
    raise exception 'Interview details can only be scheduled during assessment or interview stage.';
  end if;
  update public.recruitment_applications as application_row
  set interview_at = scheduled_at,
      interview_location = trim(meeting_location),
      interview_details = trim(coalesce(applicant_instructions, '')),
      updated_at = now()
  where application_row.id = target_application_id;
end;
$function$;

create or replace function public.move_recruitment_application(
  application_id uuid,
  new_stage text,
  transition_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := (select auth.uid());
  current_stage text;
  allowed boolean := false;
  scheduled_at timestamptz;
  meeting_location text;
begin
  if actor is null then
    raise exception 'Sign in to review applications.';
  end if;
  select a.stage, a.interview_at, a.interview_location
    into current_stage, scheduled_at, meeting_location
  from public.recruitment_applications a
  where a.id = application_id
  for update;
  if current_stage is null then
    raise exception 'Application not found.';
  end if;

  if current_stage = 'submitted' and new_stage in ('cot_review','rejected') then
    allowed := public.has_permission('cot.reviewer');
  elsif current_stage = 'cot_review' and new_stage in ('hr_review','rejected') then
    allowed := public.has_permission('cot.reviewer');
  elsif current_stage = 'hr_review' and new_stage in ('assessment','rejected') then
    allowed := public.has_permission('hr.reviewer');
  elsif current_stage = 'assessment' and new_stage in ('interview','rejected') then
    allowed := public.has_permission('hr.reviewer');
  elsif current_stage = 'interview' and new_stage in ('accepted','rejected') then
    allowed := public.has_permission('hr.reviewer');
  end if;
  if not allowed then
    raise exception 'You are not authorised to make this application stage transition.';
  end if;
  if current_stage = 'assessment' and new_stage = 'interview' then
    if scheduled_at is null or scheduled_at <= now() then
      raise exception 'Set a future interview date and time before moving this application to interview.';
    end if;
    if nullif(trim(coalesce(meeting_location, '')), '') is null then
      raise exception 'Set the interview location or meeting method before moving this application to interview.';
    end if;
  end if;

  update public.recruitment_applications as application_row
  set stage = new_stage,
      updated_at = now(),
      closed_at = case when new_stage in ('accepted','rejected') then now() else null end
  where application_row.id = application_id;

  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values(application_id, actor, current_stage, new_stage, trim(coalesce(transition_note,'')));
end;
$function$;

revoke all on function public.schedule_recruitment_interview(uuid,timestamptz,text,text) from public, anon;
grant execute on function public.schedule_recruitment_interview(uuid,timestamptz,text,text) to authenticated;
revoke all on function public.move_recruitment_application(uuid,text,text) from public, anon;
grant execute on function public.move_recruitment_application(uuid,text,text) to authenticated;