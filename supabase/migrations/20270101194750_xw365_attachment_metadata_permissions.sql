drop policy if exists "Sender can register XW365 attachments" on public.xw365_attachments;
create policy "Sender can register XW365 attachments" on public.xw365_attachments for insert to authenticated with check (
 exists(select 1 from public.xw365_messages m where m.id=message_id and m.sender_profile_id=(select auth.uid()))
 and split_part(storage_path,'/',1)=(select auth.uid())::text
);
grant insert on public.xw365_attachments to authenticated;
