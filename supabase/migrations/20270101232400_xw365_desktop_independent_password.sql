create schema if not exists private;
create extension if not exists pgcrypto with schema extensions;
create table if not exists private.xw365_desktop_credentials (
 profile_id uuid primary key references public.profiles(id) on delete cascade,
 password_hash text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table private.xw365_desktop_credentials enable row level security;
revoke all on private.xw365_desktop_credentials from public, anon, authenticated;
create table if not exists private.xw365_desktop_login_attempts (
 email_key text primary key, failed_attempts integer not null default 0, locked_until timestamptz, updated_at timestamptz not null default now()
);
alter table private.xw365_desktop_login_attempts enable row level security;
revoke all on private.xw365_desktop_login_attempts from public, anon, authenticated;
create or replace function public.xw365_desktop_has_password()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select 1 from private.xw365_desktop_credentials c where c.profile_id=(select auth.uid())); $$;
create or replace function public.xw365_desktop_set_password(new_password text)
returns void language plpgsql security definer set search_path = ''
as $$
declare profile_email text;
begin
 if (select auth.uid()) is null then raise exception 'Sign in to your main WYRPC account first.'; end if;
 if new_password is null or length(new_password)<10 or length(new_password)>128 then raise exception 'Choose a desktop password between 10 and 128 characters.'; end if;
 select lower(trim(internal_email)) into profile_email from public.profiles where id=(select auth.uid());
 if profile_email is null or profile_email='' then raise exception 'Your WYRPC profile does not have an internal email address yet.'; end if;
 insert into private.xw365_desktop_credentials(profile_id,password_hash) values((select auth.uid()),extensions.crypt(new_password,extensions.gen_salt('bf',12)))
 on conflict(profile_id) do update set password_hash=excluded.password_hash,updated_at=now();
end; $$;
create or replace function public.xw365_desktop_login(login_email text,login_password text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare normalized_email text:=lower(trim(coalesce(login_email,''))); email_key text; stored_hash text; attempts integer; lock_time timestamptz;
begin
 if length(normalized_email)<3 or length(normalized_email)>254 or login_password is null or length(login_password)>128 then return false; end if;
 email_key:=encode(extensions.digest(normalized_email,'sha256'),'hex');
 select failed_attempts,locked_until into attempts,lock_time from private.xw365_desktop_login_attempts where xw365_desktop_login_attempts.email_key=xw365_desktop_login.email_key;
 if lock_time is not null and lock_time>now() then return false; end if;
 select c.password_hash into stored_hash from public.profiles p join private.xw365_desktop_credentials c on c.profile_id=p.id where lower(trim(p.internal_email))=normalized_email limit 1;
 if stored_hash is not null and stored_hash=extensions.crypt(login_password,stored_hash) then
  delete from private.xw365_desktop_login_attempts where private.xw365_desktop_login_attempts.email_key=xw365_desktop_login.email_key; return true;
 end if;
 insert into private.xw365_desktop_login_attempts(email_key,failed_attempts,locked_until,updated_at) values(email_key,1,null,now())
 on conflict(email_key) do update set failed_attempts=case when private.xw365_desktop_login_attempts.updated_at<now()-interval '15 minutes' then 1 else private.xw365_desktop_login_attempts.failed_attempts+1 end,
 locked_until=case when (case when private.xw365_desktop_login_attempts.updated_at<now()-interval '15 minutes' then 1 else private.xw365_desktop_login_attempts.failed_attempts+1 end)>=5 then now()+interval '15 minutes' else null end,updated_at=now();
 return false;
end; $$;
revoke all on function public.xw365_desktop_has_password() from public,anon;
revoke all on function public.xw365_desktop_set_password(text) from public,anon;
revoke all on function public.xw365_desktop_login(text,text) from public;
grant execute on function public.xw365_desktop_has_password() to authenticated;
grant execute on function public.xw365_desktop_set_password(text) to authenticated;
grant execute on function public.xw365_desktop_login(text,text) to anon,authenticated;
