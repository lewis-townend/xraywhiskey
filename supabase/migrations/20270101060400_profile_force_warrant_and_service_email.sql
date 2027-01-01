create sequence if not exists public.profile_force_number_seq start with 1001;
alter table public.profiles add column if not exists force_number bigint;
alter table public.profiles add column if not exists warrant_number text;
alter table public.services add column if not exists email_ending text not null default 'xw365.internal';

alter table public.profiles disable trigger protect_web_dev_profile_before_change;
update public.profiles set force_number=nextval('public.profile_force_number_seq') where force_number is null;
update public.profiles set warrant_number='WYRP-' || lpad(force_number::text,6,'0') where warrant_number is null;
alter table public.profiles enable trigger protect_web_dev_profile_before_change;

alter table public.profiles alter column force_number set default nextval('public.profile_force_number_seq');
alter table public.profiles alter column force_number set not null;
alter table public.profiles alter column warrant_number set not null;
create unique index if not exists profiles_force_number_uidx on public.profiles(force_number);
create unique index if not exists profiles_warrant_number_uidx on public.profiles(warrant_number);
alter table public.services drop constraint if exists services_email_ending_format;
alter table public.services add constraint services_email_ending_format check (email_ending ~ '^[a-zA-Z0-9.-]+$' and position('@' in email_ending)=0);

create or replace function public.xw365_build_internal_email(p_profile_id uuid)
returns text language plpgsql stable security definer set search_path=public
as $$
declare v_first text; v_last text; v_force bigint; v_ending text;
begin
 select p.first_name,p.last_name,p.force_number,coalesce(s.email_ending,'xw365.internal')
 into v_first,v_last,v_force,v_ending
 from public.profiles p left join public.services s on s.id=p.service_id where p.id=p_profile_id;
 if not found then return null; end if;
 return lower(regexp_replace(trim(coalesce(v_first,'')),'[^a-zA-Z0-9]+','','g'))||'.'||
 lower(regexp_replace(trim(coalesce(v_last,'')),'[^a-zA-Z0-9]+','','g'))||v_force::text||'@'||lower(v_ending);
end; $$;

create or replace function public.assign_xw365_internal_email()
returns trigger language plpgsql security definer set search_path=public
as $$
begin
 if new.force_number is null then new.force_number:=nextval('public.profile_force_number_seq'); end if;
 if new.warrant_number is null then new.warrant_number:='WYRP-'||lpad(new.force_number::text,6,'0'); end if;
 if tg_op='INSERT' or new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name
 or new.service_id is distinct from old.service_id or new.force_number is distinct from old.force_number then
   new.internal_email:=lower(regexp_replace(trim(coalesce(new.first_name,'')),'[^a-zA-Z0-9]+','','g'))||'.'||
    lower(regexp_replace(trim(coalesce(new.last_name,'')),'[^a-zA-Z0-9]+','','g'))||new.force_number::text||'@'||
    coalesce((select lower(s.email_ending) from public.services s where s.id=new.service_id),'xw365.internal');
 end if;
 return new;
end; $$;
drop trigger if exists profiles_assign_xw365_internal_email on public.profiles;
create trigger profiles_assign_xw365_internal_email before insert or update of first_name,last_name,service_id,force_number on public.profiles
for each row execute function public.assign_xw365_internal_email();

create or replace function public.hornbill_update_service_email_ending(p_service_id text,p_email_ending text)
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_ending text:=lower(trim(both '@' from btrim(coalesce(p_email_ending,'')))); v_count integer;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
 if not (public.has_permission('configuration.manage') or exists(select 1 from public.protected_account_permissions pap where pap.profile_id=(select auth.uid()) and pap.permission_key in ('web.dev','super.admin'))) then raise exception 'Community configuration permission is required.'; end if;
 if v_ending !~ '^[a-z0-9.-]+$' then raise exception 'Enter a valid email ending, without the @ symbol.'; end if;
 update public.services set email_ending=v_ending where id=p_service_id;
 if not found then raise exception 'Service not found.'; end if;
 alter table public.profiles disable trigger protect_web_dev_profile_before_change;
 update public.profiles set internal_email=public.xw365_build_internal_email(id) where service_id=p_service_id;
 get diagnostics v_count=row_count;
 alter table public.profiles enable trigger protect_web_dev_profile_before_change;
 return jsonb_build_object('service_id',p_service_id,'email_ending',v_ending,'updated_profiles',v_count);
exception when others then
 alter table public.profiles enable trigger protect_web_dev_profile_before_change;
 raise;
end; $$;

create or replace function public.hornbill_refresh_all_internal_emails()
returns jsonb language plpgsql security definer set search_path=public
as $$
declare v_count integer;
begin
 if (select auth.uid()) is null then raise exception 'Authentication required.'; end if;
 if not (public.has_permission('configuration.manage') or exists(select 1 from public.protected_account_permissions pap where pap.profile_id=(select auth.uid()) and pap.permission_key in ('web.dev','super.admin'))) then raise exception 'Community configuration permission is required.'; end if;
 alter table public.profiles disable trigger protect_web_dev_profile_before_change;
 update public.profiles set internal_email=public.xw365_build_internal_email(id);
 get diagnostics v_count=row_count;
 alter table public.profiles enable trigger protect_web_dev_profile_before_change;
 return jsonb_build_object('updated_profiles',v_count);
exception when others then
 alter table public.profiles enable trigger protect_web_dev_profile_before_change;
 raise;
end; $$;
revoke all on function public.hornbill_update_service_email_ending(text,text) from public,anon;
revoke all on function public.hornbill_refresh_all_internal_emails() from public,anon;
grant execute on function public.hornbill_update_service_email_ending(text,text) to authenticated;
grant execute on function public.hornbill_refresh_all_internal_emails() to authenticated;
