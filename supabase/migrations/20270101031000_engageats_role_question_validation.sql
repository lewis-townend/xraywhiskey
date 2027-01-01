update public.recruitment_form_config
set config = jsonb_set(
  config,
  '{pages,2,questions}',
  (config #> '{pages,2,questions}') || '[
    {"id":"police_officer_role","label":"What is a Police Officer to you, and what do you think the role involves within WYRP?","type":"textarea","required":true,"service_ids":["police"],"role_ids":["police_officer"]},
    {"id":"police_staff_role","label":"What do you think good Police Staff contribute to an effective police service?","type":"textarea","required":true,"service_ids":["police"],"role_ids":["police_staff"]},
    {"id":"special_constable_role","label":"What does volunteering as a Special Constable mean to you, and how would you balance that commitment with your other responsibilities?","type":"textarea","required":true,"service_ids":["police"],"role_ids":["special_constable"]},
    {"id":"pcso_role","label":"How would a Police Community Support Officer contribute positively to local communities?","type":"textarea","required":true,"service_ids":["police"],"role_ids":["pcso"]},
    {"id":"control_room_role","label":"Why are clear communication and accurate information important in a police control room role?","type":"textarea","required":true,"service_ids":["police"],"role_ids":["control_room"]},
    {"id":"firefighter_role","label":"What does being a firefighter involve beyond attending incidents?","type":"textarea","required":true,"service_ids":["fire"],"role_ids":["firefighter"]},
    {"id":"fire_control_role","label":"What skills do you think are important when handling calls and coordinating fire service resources?","type":"textarea","required":true,"service_ids":["fire"],"role_ids":["fire_control"]},
    {"id":"fire_staff_role","label":"How could Fire Service Staff support operational crews and the wider service?","type":"textarea","required":true,"service_ids":["fire"],"role_ids":["fire_staff"]},
    {"id":"paramedic_role","label":"What does patient-centred care mean to you in the role of a paramedic?","type":"textarea","required":true,"service_ids":["ambulance"],"role_ids":["paramedic"]},
    {"id":"emt_role","label":"How would you demonstrate professionalism and work within your training as an Emergency Medical Technician?","type":"textarea","required":true,"service_ids":["ambulance"],"role_ids":["emergency_medical_technician"]},
    {"id":"ambulance_control_role","label":"What makes accurate call handling and calm communication important in the Emergency Operations Centre?","type":"textarea","required":true,"service_ids":["ambulance"],"role_ids":["ambulance_control"]},
    {"id":"ambulance_staff_role","label":"How could Ambulance Service Staff support patient care and the wider service?","type":"textarea","required":true,"service_ids":["ambulance"],"role_ids":["ambulance_staff"]}
  ]'::jsonb
),
updated_at = now()
where id = true;

create or replace function public.submit_recruitment_application_draft(target_application_id uuid, application_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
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
    select 1 from jsonb_array_elements(cfg->'services') s where s->>'id' = application_data->>'service_id'
  ) into service_found;
  select exists (
    select 1 from jsonb_array_elements(cfg->'services') s,
      lateral jsonb_array_elements(coalesce(s->'roles','[]'::jsonb)) r
    where s->>'id' = application_data->>'service_id' and r->>'id' = application_data->>'role_id'
  ) into role_found;
  if not service_found or not role_found then raise exception 'Choose a valid service and role.'; end if;
  if coalesce((application_data->'declarations'->>'truth_declaration')::boolean, false) is not true
     or coalesce((application_data->'declarations'->>'tos_agreement')::boolean, false) is not true then
    raise exception 'You must accept both required declarations before submitting.';
  end if;
  for q in
    select value from jsonb_array_elements(cfg->'pages') p
    cross join lateral jsonb_array_elements(coalesce(p->'questions','[]'::jsonb)) value
    where coalesce((value->>'required')::boolean, false)
      and (coalesce(value->'service_ids','[]'::jsonb) = '[]'::jsonb or (value->'service_ids') ? (application_data->>'service_id'))
      and (coalesce(value->'role_ids','[]'::jsonb) = '[]'::jsonb or (value->'role_ids') ? (application_data->>'role_id'))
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
$$;

revoke all on function public.submit_recruitment_application_draft(uuid,jsonb) from public, anon;
grant execute on function public.submit_recruitment_application_draft(uuid,jsonb) to authenticated;
