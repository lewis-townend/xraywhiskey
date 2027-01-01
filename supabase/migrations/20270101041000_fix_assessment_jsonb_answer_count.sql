create or replace function public.submit_recruitment_assessment(
  target_application_id uuid,
  answers jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  actor uuid := (select auth.uid());
  applicant uuid;
  current_stage text;
  answer_count integer;
begin
  if actor is null then
    raise exception 'Sign in to submit your assessment.';
  end if;
  if jsonb_typeof(coalesce(submit_recruitment_assessment.answers, '{}'::jsonb)) <> 'object' then
    raise exception 'Assessment answers must be an object.';
  end if;
  select count(*)::integer into answer_count
  from jsonb_object_keys(coalesce(submit_recruitment_assessment.answers, '{}'::jsonb));
  if answer_count < 1 then
    raise exception 'Complete the assessment before submitting.';
  end if;
  if exists (
    select 1 from jsonb_each_text(submit_recruitment_assessment.answers) as answer_item(question_id, answer_text)
    where char_length(trim(answer_item.answer_text)) < 1 or char_length(answer_item.answer_text) > 5000
  ) then
    raise exception 'Every assessment question needs an answer of 1 to 5000 characters.';
  end if;
  select a.applicant_profile_id, a.stage into applicant, current_stage
  from public.recruitment_applications a where a.id = target_application_id for update;
  if applicant is null or applicant <> actor then raise exception 'Application not found.'; end if;
  if current_stage <> 'assessment' then raise exception 'This application is not currently at the assessment stage.'; end if;
  update public.recruitment_applications as application_row
  set application_data = coalesce(application_row.application_data, '{}'::jsonb)
      || jsonb_build_object('assessment_answers', coalesce(submit_recruitment_assessment.answers, '{}'::jsonb)),
      updated_at = now()
  where application_row.id = target_application_id;
  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values (target_application_id, actor, 'assessment', 'assessment', 'Applicant submitted their assessment answers.');
end;
$function$;
revoke all on function public.submit_recruitment_assessment(uuid, jsonb) from public, anon;
grant execute on function public.submit_recruitment_assessment(uuid, jsonb) to authenticated;