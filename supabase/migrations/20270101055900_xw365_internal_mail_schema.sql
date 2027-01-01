-- XW365 fictional internal email. This system is website-only and does not use SMTP.
alter table public.profiles add column if not exists internal_email text;

create or replace function public.assign_xw365_internal_email()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.internal_email is null or btrim(new.internal_email) = '' then
    new.internal_email := 'xw' || substr(replace(new.id::text, '-', ''), 1, 12) || '@xw365.internal';
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_assign_xw365_internal_email on public.profiles;
create trigger profiles_assign_xw365_internal_email
before insert or update of internal_email on public.profiles
for each row execute function public.assign_xw365_internal_email();

-- Keep the protected Web Developer profile immutable; its address is derived by
-- the directory/mailbox RPCs rather than written to that protected profile.
update public.profiles p
set internal_email = 'xw' || substr(replace(p.id::text, '-', ''), 1, 12) || '@xw365.internal'
where (p.internal_email is null or btrim(p.internal_email) = '')
  and not exists (select 1 from public.protected_account_permissions pap where pap.profile_id = p.id and pap.permission_key = 'web.dev');

create unique index if not exists profiles_internal_email_uidx
on public.profiles (lower(internal_email)) where internal_email is not null;
alter table public.profiles drop constraint if exists profiles_internal_email_format_check;
alter table public.profiles add constraint profiles_internal_email_format_check
check (internal_email is null or internal_email ~ '^xw[0-9a-f]{12}@xw365[.]internal$');

create table if not exists public.xw365_messages (
  id uuid primary key default gen_random_uuid(),
  sender_profile_id uuid not null references public.profiles(id) on delete cascade,
  recipient_profile_id uuid not null references public.profiles(id) on delete cascade,
  subject text not null check (length(btrim(subject)) between 1 and 180),
  body text not null check (length(btrim(body)) between 1 and 20000),
  sent_at timestamptz not null default now(),
  read_at timestamptz,
  sender_deleted_at timestamptz,
  recipient_deleted_at timestamptz,
  constraint xw365_no_self_mail check (sender_profile_id <> recipient_profile_id)
);
create index if not exists xw365_messages_recipient_inbox_idx on public.xw365_messages(recipient_profile_id,sent_at desc) where recipient_deleted_at is null;
create index if not exists xw365_messages_sender_sent_idx on public.xw365_messages(sender_profile_id,sent_at desc) where sender_deleted_at is null;

alter table public.xw365_messages enable row level security;
revoke all on public.xw365_messages from anon, public;
grant select, insert, update on public.xw365_messages to authenticated;

drop policy if exists xw365_messages_read_participant on public.xw365_messages;
create policy xw365_messages_read_participant on public.xw365_messages for select to authenticated
using ((sender_profile_id=(select auth.uid()) and sender_deleted_at is null) or (recipient_profile_id=(select auth.uid()) and recipient_deleted_at is null));

drop policy if exists xw365_messages_send_as_self on public.xw365_messages;
create policy xw365_messages_send_as_self on public.xw365_messages for insert to authenticated
with check (sender_profile_id=(select auth.uid()) and recipient_profile_id<>(select auth.uid()) and exists(select 1 from public.profiles p where p.id=recipient_profile_id));

drop policy if exists xw365_messages_update_participant on public.xw365_messages;
create policy xw365_messages_update_participant on public.xw365_messages for update to authenticated
using ((recipient_profile_id=(select auth.uid()) and recipient_deleted_at is null) or (sender_profile_id=(select auth.uid()) and sender_deleted_at is null))
with check ((recipient_profile_id=(select auth.uid()) and sender_profile_id<>(select auth.uid())) or (sender_profile_id=(select auth.uid()) and recipient_profile_id<>(select auth.uid())));

create or replace function public.xw365_directory(search_text text default '')
returns table(profile_id uuid, display_name text, internal_email text)
language sql stable security definer set search_path = '' as $$
select p.id, coalesce(nullif(btrim(p.display_name),''),'WYRP Member'),
coalesce(p.internal_email,'xw'||substr(replace(p.id::text,'-',''),1,12)||'@xw365.internal')
from public.profiles p where auth.uid() is not null
and (nullif(btrim(search_text),'') is null
or coalesce(p.internal_email,'xw'||substr(replace(p.id::text,'-',''),1,12)||'@xw365.internal') ilike '%'||btrim(search_text)||'%'
or coalesce(p.display_name,'') ilike '%'||btrim(search_text)||'%')
order by coalesce(nullif(btrim(p.display_name),''),'WYRP Member') limit 30;
$$;
revoke all on function public.xw365_directory(text) from public, anon;
grant execute on function public.xw365_directory(text) to authenticated;
