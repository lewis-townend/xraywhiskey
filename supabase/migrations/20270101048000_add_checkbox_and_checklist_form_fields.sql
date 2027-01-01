create or replace function private.validate_community_library_submission()
returns trigger
language plpgsql
security definer
set search_path to ''
as $function$
declare
  fields jsonb;
  field jsonb;
  field_id text;
  field_value text;
  allowed_options jsonb;
  selected_options jsonb;
begin
  if (select auth.uid()) is null or new.applicant_profile_id <> (select auth.uid()) then
    raise exception 'You can only submit a form as your own account.';
  end if;

  select i.form_fields into fields
  from public.community_library_items i
  where i.id = new.item_id and i.item_type = 'form' and i.is_published
    and private.can_access_library_item(i.id);
  if fields is null then raise exception 'This form is unavailable or you do not have access.'; end if;

  for field in select element from jsonb_array_elements(fields) as field_rows(element) loop
    field_id := field ->> 'id';
    field_value := nullif(btrim(coalesce(new.answers ->> field_id, '')), '');
    allowed_options := coalesce(field -> 'options', '[]'::jsonb);

    if field ->> 'type' = 'checkbox' then
      if coalesce((field ->> 'required')::boolean, false) and field_value is distinct from 'true' then
        raise exception 'Please tick the required checkbox: %', coalesce(field ->> 'label', 'Required checkbox');
      end if;
      if field_value is not null and field_value not in ('true', 'false') then
        raise exception 'Choose a valid checkbox value for: %', coalesce(field ->> 'label', 'Checkbox');
      end if;
    elsif field ->> 'type' = 'checklist' then
      if field_value is not null then
        begin
          selected_options := field_value::jsonb;
        exception when others then
          raise exception 'Choose valid checklist options for: %', coalesce(field ->> 'label', 'Checklist');
        end;
        if jsonb_typeof(selected_options) <> 'array' then
          raise exception 'Choose valid checklist options for: %', coalesce(field ->> 'label', 'Checklist');
        end if;
        if exists (
          select 1 from jsonb_array_elements_text(selected_options) as selected_rows(option_value)
          where not exists (
            select 1 from jsonb_array_elements_text(allowed_options) as option_rows(option_value)
            where option_rows.option_value = selected_rows.option_value
          )
        ) then
          raise exception 'Choose valid checklist options for: %', coalesce(field ->> 'label', 'Checklist');
        end if;
        if coalesce((field ->> 'required')::boolean, false) and jsonb_array_length(selected_options) = 0 then
          raise exception 'Choose at least one option for: %', coalesce(field ->> 'label', 'Required checklist');
        end if;
      elsif coalesce((field ->> 'required')::boolean, false) then
        raise exception 'Choose at least one option for: %', coalesce(field ->> 'label', 'Required checklist');
      end if;
    elsif coalesce((field ->> 'required')::boolean, false) and field_value is null then
      raise exception 'Please answer the required question: %', coalesce(field ->> 'label', 'Required question');
    end if;

    if field_value is not null and field ->> 'type' = 'select' then
      if not exists (
        select 1 from jsonb_array_elements_text(allowed_options) as option_rows(option_value)
        where option_rows.option_value = field_value
      ) then
        raise exception 'Choose a valid option for: %', coalesce(field ->> 'label', 'Dropdown question');
      end if;
    end if;
  end loop;

  if exists (
    select 1
    from jsonb_object_keys(new.answers) as answer_rows(answer_key)
    where not exists (
      select 1 from jsonb_array_elements(fields) as field_rows(element)
      where field_rows.element ->> 'id' = answer_rows.answer_key
    )
  ) then raise exception 'The response contains an unknown question.'; end if;
  return new;
end;
$function$;
