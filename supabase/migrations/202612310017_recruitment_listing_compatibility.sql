-- Compatibility update for recruitment applications created by migration 016.
-- Drops the earlier list function first because PostgreSQL cannot change a
-- function's OUT/RETURNS TABLE shape with CREATE OR REPLACE.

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
  closed_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  actor uuid := (select auth.uid());
begin
  if actor is null then
    raise exception 'Sign in to view applications.';
  end if;

  if not (
    public.has_permission('cot.reviewer')
    or public.has_permission('hr.reviewer')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    return query
      select a.id, a.applicant_profile_id,
             coalesce(p.display_name, 'Applicant'),
             a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      where a.applicant_profile_id = actor
      order by a.created_at desc;
  else
    return query
      select a.id, a.applicant_profile_id,
             coalesce(p.display_name, 'Applicant'),
             a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      order by a.created_at desc;
  end if;
end;
$$;

create or replace function public.submit_recruitment_application(application_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_id uuid;
  actor uuid := (select auth.uid());
begin
  if actor is null then
    raise exception 'Sign in before submitting an application.';
  end if;

  if jsonb_typeof(coalesce(application_data, '{}'::jsonb)) <> 'object' then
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
  values (actor, coalesce(application_data, '{}'::jsonb))
  returning id into new_id;

  insert into public.recruitment_application_history(
    application_id, actor_profile_id, from_stage, to_stage, note
  )
  values (new_id, actor, null, 'submitted', 'Application submitted.');

  return new_id;
end;
$$;

revoke all on function public.list_recruitment_applications() from public, anon;
revoke all on function public.submit_recruitment_application(jsonb) from public, anon;
grant execute on function public.list_recruitment_applications() to authenticated;
grant execute on function public.submit_recruitment_application(jsonb) to authenticated;
