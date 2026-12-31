-- Enforce one open recruitment application per member, including concurrent submissions.
-- Keep the friendly duplicate check while the partial unique index handles concurrent submissions.
create or replace function public.submit_recruitment_application(application_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $body$
declare
  new_id uuid;
  actor uuid := (select auth.uid());
begin
  if actor is null then
    raise exception 'Sign in before submitting an application.';
  end if;
  if jsonb_typeof(coalesce($1, '{}'::jsonb)) <> 'object' then
    raise exception 'Application details must be an object.';
  end if;
  if exists (
    select 1
    from public.recruitment_applications a
    where a.applicant_profile_id = actor
      and a.stage not in ('accepted', 'rejected')
  ) then
    raise exception 'You already have an application being reviewed.';
  end if;

  insert into public.recruitment_applications(applicant_profile_id, application_data)
  values (actor, coalesce($1, '{}'::jsonb))
  returning id into new_id;

  insert into public.recruitment_application_history(
    application_id, actor_profile_id, from_stage, to_stage, note
  ) values (
    new_id, actor, null, 'submitted', 'Application submitted.'
  );

  return new_id;
exception
  when unique_violation then
    raise exception 'You already have an application being reviewed.';
end;
$body$;

revoke all on function public.submit_recruitment_application(jsonb) from public, anon;
grant execute on function public.submit_recruitment_application(jsonb) to authenticated;

create unique index if not exists recruitment_applications_one_open_per_applicant_idx
  on public.recruitment_applications(applicant_profile_id)
  where stage not in ('accepted', 'rejected');

-- Record the final HR decision, applicant-facing explanation and private reviewer note atomically.
create or replace function public.decide_recruitment_application(
  target_application_id uuid,
  decision text,
  applicant_message text default '',
  reviewer_note text default ''
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
  current_stage text;
  applicant_id uuid;
  clean_message text := trim(coalesce($3, ''));
  clean_reviewer_note text := trim(coalesce($4, ''));
begin
  if actor is null then
    raise exception 'Sign in to record an application decision.';
  end if;
  if not (public.has_permission('hr.reviewer') or public.has_permission('web.dev') or public.has_permission('super.admin')) then
    raise exception 'Only HR reviewers can make the final application decision.';
  end if;
  if $2 not in ('accepted', 'rejected') then
    raise exception 'The decision must be accepted or rejected.';
  end if;
  if char_length(clean_message) > 1000 then
    raise exception 'The applicant update must be 1000 characters or fewer.';
  end if;
  if char_length(clean_reviewer_note) > 5000 then
    raise exception 'The private reviewer note must be 5000 characters or fewer.';
  end if;

  select a.stage, a.applicant_profile_id
    into current_stage, applicant_id
  from public.recruitment_applications a
  where a.id = $1
  for update;

  if current_stage is null then
    raise exception 'Application not found.';
  end if;
  if current_stage <> 'interview' then
    raise exception 'A final decision can only be recorded after the interview stage.';
  end if;

  update public.recruitment_applications
  set stage = $2,
      updated_at = now(),
      closed_at = now()
  where id = $1;

  insert into public.recruitment_application_history(
    application_id, actor_profile_id, from_stage, to_stage, note
  ) values (
    $1, actor, current_stage, $2, clean_message
  );

  if clean_reviewer_note <> '' then
    insert into public.recruitment_application_comments(
      application_id, author_profile_id, visibility, comment
    ) values (
      $1, actor, 'hr_private', clean_reviewer_note
    );
  end if;
end;
$$;

revoke all on function public.decide_recruitment_application(uuid,text,text,text) from public, anon;
grant execute on function public.decide_recruitment_application(uuid,text,text,text) to authenticated;
