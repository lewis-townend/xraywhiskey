-- Fix ambiguous JSONB element alias in staged application submission validation.
create or replace function public.submit_recruitment_application_draft(target_application_id uuid, application_data jsonb)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  actor uuid := (select auth.uid());
  cfg jsonb;
  q jsonb;
  answer_value text;
  service_found boolean;
  role_found boolean;
begin
  if actor is null then raise exception 'Sign in before submitting an application.'; end if;
  if jsonb_typeof(coalesce(application_data, '{}'::jsonb)) <> 'object' then raise exception 'Application details must be an object.'; end if;
  select config into cfg from public.recruitment_form_config where id = true;
  if cfg is null then raise exception 'The application form is not configured.'; end if;
  select exists (
    select 1 from jsonb_array_elements(cfg->'services') as service_item(item)
    where service_item.item->>'id' = application_data->>'service_id'
  ) into service_found;
  select exists (
    select 1 from jsonb_array_elements(cfg->'services') as service_item(item),
      lateral jsonb_array_elements(coalesce(service_item.item->'roles','[]'::jsonb)) as role_item(item)
    where service_item.item->>'id' = application_data->>'service_id'
      and role_item.item->>'id' = application_data->>'role_id'
  ) into role_found;
  if not service_found or not role_found then raise exception 'Choose a valid service and role.'; end if;
  if coalesce((application_data->'declarations'->>'truth_declaration')::boolean, false) is not true
     or coalesce((application_data->'declarations'->>'tos_agreement')::boolean, false) is not true then
    raise exception 'You must accept both required declarations before submitting.';
  end if;
  for q in
    select question_item.item
    from jsonb_array_elements(cfg->'pages') as page_item(item)
    cross join lateral jsonb_array_elements(coalesce(page_item.item->'questions','[]'::jsonb)) as question_item(item)
    where coalesce((question_item.item->>'required')::boolean, false)
      and (coalesce(question_item.item->'service_ids','[]'::jsonb) = '[]'::jsonb or (question_item.item->'service_ids') ? (application_data->>'service_id'))
      and (coalesce(question_item.item->'role_ids','[]'::jsonb) = '[]'::jsonb or (question_item.item->'role_ids') ? (application_data->>'role_id'))
  loop
    answer_value := nullif(btrim(coalesce(application_data->'answers'->>(q->>'id'),'')), '');
    if answer_value is null then raise exception 'Please complete the required question: %', q->>'label'; end if;
  end loop;
  update public.recruitment_applications a
    set application_data = coalesce(submit_recruitment_application_draft.application_data, '{}'::jsonb),
        stage = 'submitted', updated_at = now()
    where a.id = target_application_id and a.applicant_profile_id = actor and a.stage = 'draft';
  if not found then raise exception 'This draft could not be found or is no longer editable.'; end if;
  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values (target_application_id, actor, null, 'submitted', 'Application submitted.');
  return target_application_id;
end;
$function$;
