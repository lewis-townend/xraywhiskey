create or replace function public.list_recruitment_applications()
returns table(
  id uuid, applicant_profile_id uuid, applicant_name text, application_data jsonb, stage text,
  created_at timestamptz, updated_at timestamptz, closed_at timestamptz,
  interview_at timestamptz, interview_location text, interview_details text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in to view applications.'; end if;
  if not (
    public.has_permission('cot.reviewer') or public.has_permission('hr.reviewer')
    or public.has_permission('web.dev') or public.has_permission('super.admin')
  ) then
    return query
      select a.id, a.applicant_profile_id,
        coalesce(nullif(btrim(concat_ws(' ', a.application_data #>> '{answers,first_name}', a.application_data #>> '{answers,last_name}')), ''), p.display_name, 'Applicant'),
        a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at,
        a.interview_at, a.interview_location, a.interview_details
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      where a.applicant_profile_id = actor order by a.created_at desc;
  else
    return query
      select a.id, a.applicant_profile_id,
        coalesce(nullif(btrim(concat_ws(' ', a.application_data #>> '{answers,first_name}', a.application_data #>> '{answers,last_name}')), ''), p.display_name, 'Applicant'),
        a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at,
        a.interview_at, a.interview_location, a.interview_details
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      where a.stage <> 'draft'
      order by a.created_at desc;
  end if;
end;
$$;
revoke all on function public.list_recruitment_applications() from public, anon;
grant execute on function public.list_recruitment_applications() to authenticated;
