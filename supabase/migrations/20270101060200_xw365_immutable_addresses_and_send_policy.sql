create or replace function public.assign_xw365_internal_email()
returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.internal_email is not null
     and new.internal_email is distinct from old.internal_email then
    raise exception 'Your XW365 address is assigned by the system and cannot be changed.';
  end if;
  if new.internal_email is null or btrim(new.internal_email) = '' then
    new.internal_email := 'xw' || substr(replace(new.id::text, '-', ''), 1, 12) || '@xw365.internal';
  end if;
  return new;
end;
$$;

drop policy if exists xw365_messages_send_as_self on public.xw365_messages;
create policy xw365_messages_send_as_self on public.xw365_messages
for insert to authenticated
with check (
  sender_profile_id = (select auth.uid())
  and recipient_profile_id <> (select auth.uid())
);
