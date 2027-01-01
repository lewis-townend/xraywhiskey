create or replace function private.validate_community_library_submission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  fields jsonb;
  field jsonb;
  field_id text;
  field_value text;
  allowed_options jsonb;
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
    if coalesce((field ->> 'required')::boolean, false) and field_value is null then
      raise exception 'Please answer the required question: %', coalesce(field ->> 'label', 'Required question');
    end if;
    if field_value is not null and field ->> 'type' = 'select' then
      allowed_options := coalesce(field -> 'options', '[]'::jsonb);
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
$$;
revoke all on function private.validate_community_library_submission() from public, anon, authenticated;
