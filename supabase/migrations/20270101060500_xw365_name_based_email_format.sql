alter table public.profiles drop constraint if exists profiles_internal_email_format_check;
create or replace function public.xw365_build_internal_email(p_profile_id uuid)
returns text language plpgsql stable security definer set search_path=public
as $$
declare v_first text; v_last text; v_display text; v_force bigint; v_ending text;
begin
 select p.first_name,p.last_name,p.display_name,p.force_number,coalesce(s.email_ending,'xw365.internal')
 into v_first,v_last,v_display,v_force,v_ending from public.profiles p left join public.services s on s.id=p.service_id where p.id=p_profile_id;
 if not found then return null; end if;
 v_first:=coalesce(nullif(trim(v_first),''),split_part(trim(coalesce(v_display,'')),' ',1),'member');
 v_last:=coalesce(nullif(trim(v_last),''),nullif(split_part(trim(coalesce(v_display,'')),' ',2),''),'profile');
 return lower(regexp_replace(v_first,'[^a-zA-Z0-9]+','','g'))||'.'||lower(regexp_replace(v_last,'[^a-zA-Z0-9]+','','g'))||v_force::text||'@'||lower(v_ending);
end; $$;
create or replace function public.assign_xw365_internal_email()
returns trigger language plpgsql security definer set search_path=public
as $$
declare v_first text; v_last text;
begin
 if new.force_number is null then new.force_number:=nextval('public.profile_force_number_seq'); end if;
 if new.warrant_number is null then new.warrant_number:='WYRP-'||lpad(new.force_number::text,6,'0'); end if;
 if tg_op='INSERT' or new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name or new.display_name is distinct from old.display_name or new.service_id is distinct from old.service_id or new.force_number is distinct from old.force_number then
  v_first:=coalesce(nullif(trim(new.first_name),''),split_part(trim(coalesce(new.display_name,'')),' ',1),'member');
  v_last:=coalesce(nullif(trim(new.last_name),''),nullif(split_part(trim(coalesce(new.display_name,'')),' ',2),''),'profile');
  new.internal_email:=lower(regexp_replace(v_first,'[^a-zA-Z0-9]+','','g'))||'.'||lower(regexp_replace(v_last,'[^a-zA-Z0-9]+','','g'))||new.force_number::text||'@'||coalesce((select lower(s.email_ending) from public.services s where s.id=new.service_id),'xw365.internal');
 end if;
 return new;
end; $$;
alter table public.profiles disable trigger protect_web_dev_profile_before_change;
update public.profiles set internal_email=public.xw365_build_internal_email(id);
alter table public.profiles enable trigger protect_web_dev_profile_before_change;
alter table public.profiles add constraint profiles_internal_email_format_check
 check (internal_email is null or internal_email ~ '^[a-z0-9]+[.][a-z0-9]+[0-9]+@[a-z0-9.-]+$');

revoke all on function public.xw365_build_internal_email(uuid) from public,anon,authenticated;
revoke all on function public.assign_xw365_internal_email() from public,anon,authenticated;
