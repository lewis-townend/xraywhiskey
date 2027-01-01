-- Explicitly qualify JSONB RPC parameters to avoid collisions with the application_data table column.
-- Permit concurrent applications for different service/role combinations,
-- while preventing duplicate active applications for the same combination.
create unique index if not exists recruitment_applications_one_active_per_role
on public.recruitment_applications (
  applicant_profile_id,
  (application_data->>'service_id'),
  (application_data->>'role_id')
)
where stage not in ('accepted', 'rejected')
  and nullif(application_data->>'service_id','') is not null
  and nullif(application_data->>'role_id','') is not null;

create or replace function public.save_recruitment_application_draft(target_application_id uuid, application_data jsonb)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare actor uuid := (select auth.uid()); saved_id uuid;
begin
  if actor is null then raise exception 'Sign in to save your application.'; end if;
  if jsonb_typeof(coalesce(save_recruitment_application_draft.application_data, '{}'::jsonb)) <> 'object' then raise exception 'Application details must be an object.'; end if;
  if pg_column_size(save_recruitment_application_draft.application_data) > 150000 then raise exception 'Application draft is too large.'; end if;
  if target_application_id is null then
    if exists (
      select 1 from public.recruitment_applications a
      where a.applicant_profile_id = actor and a.stage not in ('accepted','rejected')
        and a.save_recruitment_application_draft.application_data->>'service_id' = save_recruitment_application_draft.application_data->>'service_id'
        and a.save_recruitment_application_draft.application_data->>'role_id' = save_recruitment_application_draft.application_data->>'role_id'
        and nullif(save_recruitment_application_draft.application_data->>'service_id','') is not null
        and nullif(save_recruitment_application_draft.application_data->>'role_id','') is not null
    ) then raise exception 'You already have an application in progress for this role.'; end if;
    insert into public.recruitment_applications(applicant_profile_id, save_recruitment_application_draft.application_data, stage)
    values (actor, coalesce(save_recruitment_application_draft.application_data, '{}'::jsonb), 'draft') returning id into saved_id;
  else
    update public.recruitment_applications a
      set save_recruitment_application_draft.application_data = coalesce(save_recruitment_application_draft.save_recruitment_application_draft.application_data, '{}'::jsonb), updated_at = now()
      where a.id = target_application_id and a.applicant_profile_id = actor and a.stage = 'draft'
      returning a.id into saved_id;
    if saved_id is null then raise exception 'This draft could not be found or is no longer editable.'; end if;
  end if;
  return saved_id;
exception when unique_violation then raise exception 'You already have an application in progress for this role.';
end;
$function$;

create or replace function public.submit_recruitment_application_draft(target_application_id uuid, application_data jsonb)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare
  actor uuid := (select auth.uid()); cfg jsonb; q jsonb; answer_value text;
  service_found boolean; role_found boolean;
begin
  if actor is null then raise exception 'Sign in before submitting an application.'; end if;
  if jsonb_typeof(coalesce(submit_recruitment_application_draft.submit_recruitment_application.application_data, '{}'::jsonb)) <> 'object' then raise exception 'Application details must be an object.'; end if;
  select config into cfg from public.recruitment_form_config where id = true;
  if cfg is null then raise exception 'The application form is not configured.'; end if;
  select exists (select 1 from jsonb_array_elements(cfg->'services') as service_item(item)
    where service_item.item->>'id' = submit_recruitment_application_draft.submit_recruitment_application.application_data->>'service_id') into service_found;
  select exists (select 1 from jsonb_array_elements(cfg->'services') as service_item(item),
    lateral jsonb_array_elements(coalesce(service_item.item->'roles','[]'::jsonb)) as role_item(item)
    where service_item.item->>'id' = submit_recruitment_application_draft.submit_recruitment_application.application_data->>'service_id'
      and role_item.item->>'id' = submit_recruitment_application_draft.submit_recruitment_application.application_data->>'role_id') into role_found;
  if not service_found or not role_found then raise exception 'Choose a valid service and role.'; end if;
  if coalesce((submit_recruitment_application_draft.submit_recruitment_application.application_data->'declarations'->>'truth_declaration')::boolean, false) is not true
     or coalesce((submit_recruitment_application_draft.submit_recruitment_application.application_data->'declarations'->>'tos_agreement')::boolean, false) is not true then
    raise exception 'You must accept both required declarations before submitting.';
  end if;
  for q in
    select question_item.item from jsonb_array_elements(cfg->'pages') as page_item(item)
    cross join lateral jsonb_array_elements(coalesce(page_item.item->'questions','[]'::jsonb)) as question_item(item)
    where coalesce((question_item.item->>'required')::boolean, false)
      and (coalesce(question_item.item->'service_ids','[]'::jsonb) = '[]'::jsonb or (question_item.item->'service_ids') ? (submit_recruitment_application_draft.submit_recruitment_application.application_data->>'service_id'))
      and (coalesce(question_item.item->'role_ids','[]'::jsonb) = '[]'::jsonb or (question_item.item->'role_ids') ? (submit_recruitment_application_draft.submit_recruitment_application.application_data->>'role_id'))
  loop
    answer_value := nullif(btrim(coalesce(submit_recruitment_application_draft.submit_recruitment_application.application_data->'answers'->>(q->>'id'),'')), '');
    if answer_value is null then raise exception 'Please complete the required question: %', q->>'label'; end if;
  end loop;
  if exists (select 1 from public.recruitment_applications a
    where a.applicant_profile_id = actor and a.id <> target_application_id
      and a.stage not in ('accepted','rejected')
      and a.submit_recruitment_application_draft.submit_recruitment_application.application_data->>'service_id' = submit_recruitment_application_draft.submit_recruitment_application.application_data->>'service_id'
      and a.submit_recruitment_application_draft.submit_recruitment_application.application_data->>'role_id' = submit_recruitment_application_draft.submit_recruitment_application.application_data->>'role_id')
  then raise exception 'You already have an application in progress for this role.'; end if;
  update public.recruitment_applications a
    set submit_recruitment_application_draft.submit_recruitment_application.application_data = coalesce(submit_recruitment_application_draft.submit_recruitment_application_draft.submit_recruitment_application.application_data, '{}'::jsonb),
        stage = 'submitted', updated_at = now()
    where a.id = target_application_id and a.applicant_profile_id = actor and a.stage = 'draft';
  if not found then raise exception 'This draft could not be found or is no longer editable.'; end if;
  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values (target_application_id, actor, null, 'submitted', 'Application submitted.');
  return target_application_id;
exception when unique_violation then raise exception 'You already have an application in progress for this role.';
end;
$function$;

create or replace function public.submit_recruitment_application(application_data jsonb)
returns uuid language plpgsql security definer set search_path to ''
as $function$
declare new_id uuid; actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in before submitting an application.'; end if;
  if jsonb_typeof(coalesce($1, '{}'::jsonb)) <> 'object' then raise exception 'Application details must be an object.'; end if;
  if exists (select 1 from public.recruitment_applications a
    where a.applicant_profile_id = actor and a.stage not in ('accepted','rejected')
      and a.application_data->>'service_id' = application_data->>'service_id'
      and a.application_data->>'role_id' = application_data->>'role_id'
      and nullif(application_data->>'service_id','') is not null
      and nullif(application_data->>'role_id','') is not null)
  then raise exception 'You already have an application in progress for this role.'; end if;
  insert into public.recruitment_applications(applicant_profile_id, application_data)
  values (actor, coalesce($1, '{}'::jsonb)) returning id into new_id;
  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values (new_id, actor, null, 'submitted', 'Application submitted.');
  return new_id;
exception when unique_violation then raise exception 'You already have an application in progress for this role.';
end;
$function$;
