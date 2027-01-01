create or replace function public.update_hornbill_organisation_record(
  p_entity text, p_id text, p_name text, p_abbreviation text, p_service_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_abbreviation text := upper(btrim(coalesce(p_abbreviation, '')));
begin
  if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
  if not (
    public.has_permission('configuration.manage')
    or exists (select 1 from public.protected_account_permissions pap
      where pap.profile_id = (select auth.uid()) and pap.permission_key in ('web.dev','super.admin'))
  ) then raise exception 'Community configuration permission is required.'; end if;
  if v_name = '' or length(v_name) > 100 then raise exception 'Enter a name between 1 and 100 characters.'; end if;
  if v_abbreviation = '' or length(v_abbreviation) > 16 then raise exception 'Enter an abbreviation between 1 and 16 characters.'; end if;
  if p_entity = 'services' then
    update public.services set name = v_name, abbreviation = v_abbreviation where id = p_id;
    if not found then raise exception 'Service not found.'; end if;
  elsif p_entity = 'divisions' then
    if p_service_id is null or not exists (select 1 from public.services where id = p_service_id) then raise exception 'Choose a valid parent service.'; end if;
    update public.divisions set name = v_name, abbreviation = v_abbreviation, service_id = p_service_id where id = p_id;
    if not found then raise exception 'Division not found.'; end if;
  else raise exception 'Unsupported organisation record type.';
  end if;
  return jsonb_build_object('id', p_id, 'entity', p_entity, 'name', v_name, 'abbreviation', v_abbreviation, 'service_id', p_service_id);
end;
$function$;
revoke all on function public.update_hornbill_organisation_record(text,text,text,text,text) from public, anon;
grant execute on function public.update_hornbill_organisation_record(text,text,text,text,text) to authenticated;
