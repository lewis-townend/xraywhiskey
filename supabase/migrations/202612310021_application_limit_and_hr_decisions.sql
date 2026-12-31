-- Enforce one open application per member and provide an atomic HR decision action.
-- Existing applications are preserved; resolve any duplicate open applications before applying this migration.
do $$
begin
  if exists (
    select 1
    from public.recruitment_applications
    where stage not in ('accepted','rejected')
    group by applicant_profile_id
    having count(*) > 1
  ) then
    raise exception 'Cannot enforce one open application: at least one member has multiple open applications. Resolve those applications, then rerun this migration.';
  end if;
end;
$$;

create unique index if not exists recruitment_applications_one_open_per_applicant_idx
  on public.recruitment_applications(applicant_profile_id)
  where stage not in ('accepted','rejected');

create or replace function public.decide_recruitment_application(
  target_application_id uuid,
  decision text,
  applicant_message text default '',
  reviewer_note text default ''
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  current_stage text;
  interview_is_scheduled boolean := false;
  clean_public_note text := trim(coalesce(applicant_message, ''));
  clean_private_note text := trim(coalesce(reviewer_note, ''));
begin
  if actor is null then raise exception 'Sign in to record an application decision.'; end if;
  if decision is null or decision not in ('accepted','rejected') then raise exception 'Decision must be accepted or rejected.'; end if;
  if not (public.has_permission('hr.reviewer') or public.has_permission('web.dev') or public.has_permission('super.admin')) then
    raise exception 'Only HR reviewers can make the final application decision.';
  end if;

  select a.stage, (a.interview_at is not null)
    into current_stage, interview_is_scheduled
  from public.recruitment_applications a
  where a.id = target_application_id
  for update;

  if current_stage is null then raise exception 'Application not found.'; end if;
  if current_stage <> 'interview' then raise exception 'A final decision can only be recorded after the interview stage.'; end if;
  if not interview_is_scheduled then raise exception 'An interview must be scheduled before a final decision can be recorded.'; end if;

  update public.recruitment_applications
  set stage = decision, updated_at = now(), closed_at = now()
  where id = target_application_id;

  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values(target_application_id, actor, current_stage, decision, clean_public_note);

  if clean_private_note <> '' then
    insert into public.recruitment_application_comments(application_id, author_profile_id, visibility, comment)
    values(target_application_id, actor, 'hr_private', clean_private_note);
  end if;
end;
$$;

revoke all on function public.decide_recruitment_application(uuid,text,text,text) from public, anon;
grant execute on function public.decide_recruitment_application(uuid,text,text,text) to authenticated;

-- Final decisions must use the dedicated RPC so public and private notes are handled atomically.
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
  end if;

  if not allowed then
    raise exception 'You are not authorised to make this application stage transition. Final decisions must use the HR decision workflow.';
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
