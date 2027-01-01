revoke update on public.xw365_messages from authenticated;
drop policy if exists xw365_messages_update_participant on public.xw365_messages;

create or replace function public.xw365_mark_message_read(target_message_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in to use XW365.'; end if;
  update public.xw365_messages
    set read_at = coalesce(read_at, now())
  where id = target_message_id
    and recipient_profile_id = auth.uid()
    and recipient_deleted_at is null;
  return found;
end;
$$;
revoke all on function public.xw365_mark_message_read(uuid) from public, anon;
grant execute on function public.xw365_mark_message_read(uuid) to authenticated;
