create table if not exists public.recruitment_form_config (
  id boolean primary key default true check (id),
  config jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
alter table public.recruitment_form_config enable row level security;
revoke all on public.recruitment_form_config from anon, authenticated;

insert into public.recruitment_form_config(id, config) values (true, '{
  "services": [
    {"id":"police","name":"West Yorkshire Police","roles":[{"id":"police_officer","name":"Police Officer"},{"id":"police_staff","name":"Police Staff"},{"id":"special_constable","name":"Special Constable"},{"id":"pcso","name":"Police Community Support Officer"},{"id":"control_room","name":"Control Room"}]},
    {"id":"fire","name":"West Yorkshire Fire Service","roles":[{"id":"firefighter","name":"Firefighter"},{"id":"fire_control","name":"Fire Control"},{"id":"fire_staff","name":"Fire Service Staff"}]},
    {"id":"ambulance","name":"Yorkshire Ambulance Service","roles":[{"id":"paramedic","name":"Paramedic"},{"id":"emergency_medical_technician","name":"Emergency Medical Technician"},{"id":"ambulance_control","name":"Emergency Operations Centre"},{"id":"ambulance_staff","name":"Ambulance Service Staff"}]}
  ],
  "pages": [
    {"id":"your_details","title":"Your details","description":"Start with the details the recruitment team needs to identify your application.","questions":[
      {"id":"first_name","label":"First Name","type":"text","required":true},
      {"id":"last_name","label":"Last Name","type":"text","required":true},
      {"id":"roblox_id","label":"Roblox ID","type":"text","required":true},
      {"id":"discord_id","label":"Discord ID","type":"text","required":true},
      {"id":"country","label":"What country do you live in?","type":"text","required":true}
    ]},
    {"id":"national_sift","title":"National Sift","description":"Tell us about your motivation, judgement and suitability for the community.","questions":[
      {"id":"vetting_declaration","label":"Do you have any relevant past moderation or community-conduct issues you would like the recruitment team to consider? Please do not include sensitive personal, legal or third-party information.","type":"textarea","required":true},
      {"id":"why_join","label":"Why do you want to join West Yorkshire Roleplay?","type":"textarea","required":true},
      {"id":"role_understanding","label":"What does the role you have selected mean to you, and what do you think its responsibilities are?","type":"textarea","required":true},
      {"id":"contribution","label":"What skills or qualities would you bring to the service?","type":"textarea","required":true}
    ]},
    {"id":"role_questions","title":"Role questions","description":"Answer the questions relevant to your chosen service and role.","questions":[
      {"id":"role_scenario","label":"Describe how you would handle a disagreement with a colleague while remaining respectful and professional.","type":"textarea","required":true},
      {"id":"availability","label":"When are you generally available to take part in roleplay and training?","type":"textarea","required":true}
    ]}
  ],
  "declarations": [
    {"id":"truth_declaration","label":"I declare all information is the truth.","required":true},
    {"id":"tos_agreement","label":"I agree to West Yorkshire Roleplay Communities Terms of Service (TOS).","required":true,"url":"/terms"}
  ],
  "pipeline":[
    {"id":"submitted","label":"Submitted"},{"id":"cot_review","label":"Chief Officer Team review"},{"id":"hr_review","label":"HR review"},{"id":"assessment","label":"Assessment"},{"id":"interview","label":"Interview"},{"id":"accepted","label":"Accepted"},{"id":"rejected","label":"Not successful"}
  ]
}'::jsonb)
on conflict (id) do nothing;

create or replace function public.list_recruitment_form_config()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in to view the application form.'; end if;
  return (select config from public.recruitment_form_config where id = true);
end;
$$;

create or replace function public.save_recruitment_form_config(new_config jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in before changing recruitment settings.'; end if;
  if not (
    public.has_permission('hr.reviewer')
    or public.has_permission('configuration.manage')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then raise exception 'You do not have permission to configure recruitment.'; end if;
  if jsonb_typeof(new_config) <> 'object'
     or jsonb_typeof(new_config->'services') <> 'array'
     or jsonb_typeof(new_config->'pages') <> 'array'
     or jsonb_typeof(new_config->'declarations') <> 'array'
     or jsonb_array_length(new_config->'services') = 0
     or jsonb_array_length(new_config->'pages') = 0 then
    raise exception 'The recruitment configuration is incomplete.';
  end if;
  if pg_column_size(new_config) > 200000 then raise exception 'Recruitment configuration is too large.'; end if;
  insert into public.recruitment_form_config(id, config, updated_at, updated_by)
  values (true, new_config, now(), actor)
  on conflict (id) do update set config = excluded.config, updated_at = now(), updated_by = actor;
end;
$$;

create or replace function public.save_recruitment_application_draft(target_application_id uuid, application_data jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare actor uuid := (select auth.uid()); saved_id uuid;
begin
  if actor is null then raise exception 'Sign in to save your application.'; end if;
  if jsonb_typeof(coalesce(application_data, '{}'::jsonb)) <> 'object' then raise exception 'Application details must be an object.'; end if;
  if pg_column_size(application_data) > 150000 then raise exception 'Application draft is too large.'; end if;
  if target_application_id is null then
    if exists (select 1 from public.recruitment_applications a where a.applicant_profile_id = actor and a.stage not in ('accepted','rejected')) then
      raise exception 'You already have an application in progress.';
    end if;
    insert into public.recruitment_applications(applicant_profile_id, application_data, stage)
    values (actor, coalesce(application_data, '{}'::jsonb), 'draft') returning id into saved_id;
  else
    update public.recruitment_applications a
      set application_data = coalesce(save_recruitment_application_draft.application_data, '{}'::jsonb), updated_at = now()
      where a.id = target_application_id and a.applicant_profile_id = actor and a.stage = 'draft'
      returning a.id into saved_id;
    if saved_id is null then raise exception 'This draft could not be found or is no longer editable.'; end if;
  end if;
  return saved_id;
end;
$$;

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
  values (target_application_id, actor, 'submitted', 'submitted', 'Application submitted.');
  return target_application_id;
end;
$$;

alter table public.recruitment_applications drop constraint if exists recruitment_applications_stage_check;
alter table public.recruitment_applications add constraint recruitment_applications_stage_check
  check (stage = any (array['draft','submitted','cot_review','hr_review','assessment','interview','accepted','rejected']::text[]));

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
      select a.id, a.applicant_profile_id, coalesce(p.display_name,'Applicant'),
        a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at,
        a.interview_at, a.interview_location, a.interview_details
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      where a.applicant_profile_id = actor order by a.created_at desc;
  else
    return query
      select a.id, a.applicant_profile_id, coalesce(p.display_name,'Applicant'),
        a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at,
        a.interview_at, a.interview_location, a.interview_details
      from public.recruitment_applications a
      left join public.profiles p on p.id = a.applicant_profile_id
      where a.stage <> 'draft'
      order by a.created_at desc;
  end if;
end;
$$;

revoke all on function public.list_recruitment_form_config() from public, anon;
revoke all on function public.save_recruitment_form_config(jsonb) from public, anon;
revoke all on function public.save_recruitment_application_draft(uuid,jsonb) from public, anon;
revoke all on function public.submit_recruitment_application_draft(uuid,jsonb) from public, anon;
revoke all on function public.list_recruitment_applications() from public, anon;
grant execute on function public.list_recruitment_form_config() to authenticated;
grant execute on function public.save_recruitment_form_config(jsonb) to authenticated;
grant execute on function public.save_recruitment_application_draft(uuid,jsonb) to authenticated;
grant execute on function public.submit_recruitment_application_draft(uuid,jsonb) to authenticated;
grant execute on function public.list_recruitment_applications() to authenticated;
