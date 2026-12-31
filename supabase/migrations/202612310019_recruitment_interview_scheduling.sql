-- Interview scheduling for Engateats.
alter table public.recruitment_applications
  add column if not exists interview_at timestamptz,
  add column if not exists interview_location text not null default '',
  add column if not exists interview_details text not null default '';

drop function if exists public.list_recruitment_applications();
create function public.list_recruitment_applications()
returns table(
  id uuid,
  applicant_profile_id uuid,
  applicant_name text,
  application_data jsonb,
  stage text,
  created_at timestamptz,
  updated_at timestamptz,
  closed_at timestamptz,
  interview_at timestamptz,
  interview_location text,
  interview_details text
)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in to view applications.'; end if;
  if not (
    public.has_permission('cot.reviewer')
    or public.has_permission('hr.reviewer')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    return query
      select a.id, a.applicant_profile_id, coalesce(p.display_name, 'Applicant'),
             a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at,
             a.interview_at, a.interview_location, a.interview_details
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      where a.applicant_profile_id = actor order by a.created_at desc;
  else
    return query
      select a.id, a.applicant_profile_id, coalesce(p.display_name, 'Applicant'),
             a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at,
             a.interview_at, a.interview_location, a.interview_details
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      order by a.created_at desc;
  end if;
end;
$$;

create or replace function public.schedule_recruitment_interview(
  target_application_id uuid,
  scheduled_at timestamptz,
  meeting_location text default '',
  applicant_instructions text default ''
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare current_stage text;
begin
  if (select auth.uid()) is null then raise exception 'Sign in to schedule interviews.'; end if;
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
  if char_length(coalesce(meeting_location, '')) > 500
     or char_length(coalesce(applicant_instructions, '')) > 3000 then
    raise exception 'Interview location or instructions are too long.';
  end if;
  select a.stage into current_stage
  from public.recruitment_applications a
  where a.id = target_application_id for update;
  if current_stage is null then raise exception 'Application not found.'; end if;
  if current_stage not in ('hr_review', 'interview') then
    raise exception 'Interviews can only be scheduled during HR review or interview stage.';
  end if;
  update public.recruitment_applications
  set interview_at = scheduled_at,
      interview_location = trim(coalesce(meeting_location, '')),
      interview_details = trim(coalesce(applicant_instructions, '')),
      updated_at = now()
  where id = target_application_id;
end;
$$;

revoke all on function public.list_recruitment_applications() from public, anon;
grant execute on function public.list_recruitment_applications() to authenticated;
revoke all on function public.schedule_recruitment_interview(uuid,timestamptz,text,text) from public, anon;
grant execute on function public.schedule_recruitment_interview(uuid,timestamptz,text,text) to authenticated;
