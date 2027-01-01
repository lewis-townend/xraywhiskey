create or replace function public.xw365_desktop_login(login_email text, login_password text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
 normalized_email text := lower(trim(coalesce(login_email,'')));
 v_email_key text;
 stored_hash text;
 attempts integer;
 lock_time timestamptz;
begin
 if length(normalized_email)<3 or length(normalized_email)>254 or login_password is null or length(login_password)>128 then return false; end if;
 v_email_key:=encode(extensions.digest(normalized_email,'sha256'),'hex');
 select a.failed_attempts,a.locked_until into attempts,lock_time from private.xw365_desktop_login_attempts a where a.email_key=v_email_key;
 if lock_time is not null and lock_time>now() then return false; end if;
 select c.password_hash into stored_hash from public.profiles p join private.xw365_desktop_credentials c on c.profile_id=p.id where lower(trim(p.internal_email))=normalized_email limit 1;
 if stored_hash is not null and stored_hash=extensions.crypt(login_password,stored_hash) then
  delete from private.xw365_desktop_login_attempts a where a.email_key=v_email_key; return true;
 end if;
 insert into private.xw365_desktop_login_attempts(email_key,failed_attempts,locked_until,updated_at) values(v_email_key,1,null,now())
 on conflict(email_key) do update set failed_attempts=case when private.xw365_desktop_login_attempts.updated_at<now()-interval '15 minutes' then 1 else private.xw365_desktop_login_attempts.failed_attempts+1 end,
 locked_until=case when (case when private.xw365_desktop_login_attempts.updated_at<now()-interval '15 minutes' then 1 else private.xw365_desktop_login_attempts.failed_attempts+1 end)>=5 then now()+interval '15 minutes' else null end,updated_at=now();
 return false;
end; $$;
revoke all on function public.xw365_desktop_login(text,text) from public;
grant execute on function public.xw365_desktop_login(text,text) to anon,authenticated;