alter table public.services add column if not exists desktop_colour text not null default 'grey';
alter table public.services drop constraint if exists services_desktop_colour_check;
alter table public.services add constraint services_desktop_colour_check check (desktop_colour in ('blue','green','red','purple','grey'));

create or replace function public.update_hornbill_organisation_record(p_entity text,p_id text,p_name text,p_abbreviation text,p_service_id text default null,p_desktop_colour text default 'grey')
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  v_name text := btrim(coalesce(p_name,''));
  v_abbreviation text := upper(btrim(coalesce(p_abbreviation,'')));
  v_colour text := lower(btrim(coalesce(p_desktop_colour,'grey')));
begin
  if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
  if not (public.has_permission('configuration.manage') or exists (select 1 from public.protected_account_permissions pap where pap.profile_id=(select auth.uid()) and pap.permission_key in ('web.dev','super.admin'))) then raise exception 'Community configuration permission is required.'; end if;
  if v_name='' or length(v_name)>100 then raise exception 'Enter a name between 1 and 100 characters.'; end if;
  if v_abbreviation='' or length(v_abbreviation)>16 then raise exception 'Enter an abbreviation between 1 and 16 characters.'; end if;
  if p_entity='services' then
    if v_colour not in ('blue','green','red','purple','grey') then raise exception 'Choose a valid desktop colour.'; end if;
    update public.services set name=v_name,abbreviation=v_abbreviation,desktop_colour=v_colour where id=p_id;
    if not found then raise exception 'Service not found.'; end if;
  elsif p_entity='divisions' then
    if p_service_id is null or not exists(select 1 from public.services where id=p_service_id) then raise exception 'Choose a valid parent service.'; end if;
    update public.divisions set name=v_name,abbreviation=v_abbreviation,service_id=p_service_id where id=p_id;
    if not found then raise exception 'Division not found.'; end if;
  else raise exception 'Unsupported organisation record type.';
  end if;
  return jsonb_build_object('id',p_id,'entity',p_entity,'name',v_name,'abbreviation',v_abbreviation,'service_id',p_service_id,'desktop_colour',v_colour);
end;
$$;
revoke all on function public.update_hornbill_organisation_record(text,text,text,text,text,text) from public,anon;
grant execute on function public.update_hornbill_organisation_record(text,text,text,text,text,text) to authenticated;
drop function if exists public.update_hornbill_organisation_record(text,text,text,text,text);

create or replace function public.get_hornbill_overview()
returns jsonb language plpgsql stable security definer set search_path to ''
as $$
declare v_allowed boolean; v_result jsonb;
begin
  if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
  select public.has_permission('hornbill.access') or exists(select 1 from public.protected_account_permissions pap where pap.profile_id=(select auth.uid()) and pap.permission_key in ('web.dev','super.admin')) into v_allowed;
  if not coalesce(v_allowed,false) then raise exception 'Hornbill access is required.'; end if;
  select jsonb_build_object(
    'member_count',(select count(*) from public.profiles),
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'abbreviation',s.abbreviation,'email_ending',s.email_ending,'desktop_colour',s.desktop_colour,'member_count',(select count(*) from public.profiles p where p.service_id=s.id)) order by s.name) from public.services s),'[]'::jsonb),
    'divisions',coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'name',d.name,'abbreviation',d.abbreviation,'service_id',d.service_id,'service_name',s.name,'member_count',(select count(*) from public.profiles p where p.division_id=d.id)) order by s.name nulls last,d.name) from public.divisions d left join public.services s on s.id=d.service_id),'[]'::jsonb),
    'user_groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'abbreviation',g.abbreviation,'member_count',(select count(*) from public.profile_user_groups pg where pg.user_group_id=g.id)) order by g.name) from public.user_groups g),'[]'::jsonb),
    'training_groups',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'name',g.name,'abbreviation',g.abbreviation,'member_count',(select count(*) from public.profile_training_groups pg where pg.training_group_id=g.id)) order by g.name) from public.training_groups g),'[]'::jsonb),
    'ranks',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'member_count',(select count(*) from public.profiles p where p.rank_id=r.id)) order by r.sort_id,r.name) from public.ranks r),'[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

update public.services set desktop_colour='blue' where id='west-yorkshire-police-19b7eda85355' and desktop_colour='grey';
