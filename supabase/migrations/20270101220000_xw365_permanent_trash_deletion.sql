alter table public.xw365_message_state add column if not exists deleted_at timestamptz;

create or replace function public.xw365_permanently_delete_message(target_message_id uuid)
returns void language plpgsql security definer set search_path = ''
as $function$
declare p uuid := auth.uid(); m public.xw365_messages%rowtype; st public.xw365_message_state%rowtype;
begin
  if p is null then raise exception 'Sign in to use XW365.'; end if;
  select * into m from public.xw365_messages where id=target_message_id and (sender_profile_id=p or recipient_profile_id=p or p=any(cc_profile_ids));
  if not found then raise exception 'Message not found.'; end if;
  select * into st from public.xw365_message_state where message_id=target_message_id and profile_id=p;
  if not found or st.folder <> 'trash' then raise exception 'Only messages in Trash can be permanently deleted.'; end if;
  if m.sender_profile_id=p then
    update public.xw365_messages set sender_deleted_at=now() where id=target_message_id;
    delete from public.xw365_message_state where message_id=target_message_id and profile_id=p;
  else
    update public.xw365_message_state set deleted_at=now() where message_id=target_message_id and profile_id=p;
  end if;
end;
$function$;

revoke all on function public.xw365_permanently_delete_message(uuid) from public, anon;
grant execute on function public.xw365_permanently_delete_message(uuid) to authenticated;

create or replace function public.xw365_list_mailbox(target_mailbox text default 'inbox')
returns table(id uuid, sender_profile_id uuid, recipient_profile_id uuid, sender_name text, sender_email text, recipient_name text, recipient_email text, subject text, body text, sent_at timestamptz, read_at timestamptz, mailbox text, is_cc boolean, is_starred boolean, attachments jsonb, cc_profile_ids uuid[])
language plpgsql stable security definer set search_path = ''
as $function$
declare current_profile uuid := auth.uid();
begin
  if current_profile is null then raise exception 'Sign in to use XW365.'; end if;
  if target_mailbox not in ('inbox','sent','archive','spam','trash','starred') then raise exception 'Unknown mailbox.'; end if;
  return query
  select m.id,m.sender_profile_id,m.recipient_profile_id,
    coalesce(nullif(sender.display_name,''),'WYRP Member'),
    coalesce(sender.internal_email,'xw'||substr(replace(sender.id::text,'-',''),1,12)||'@xw365.internal'),
    coalesce(nullif(recipient.display_name,''),'WYRP Member'),
    coalesce(recipient.internal_email,'xw'||substr(replace(recipient.id::text,'-',''),1,12)||'@xw365.internal'),
    m.subject,m.body,m.sent_at,m.read_at,target_mailbox,
    (target_mailbox='inbox' and current_profile=any(m.cc_profile_ids)),coalesce(st.is_starred,false),
    coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'file_name',a.file_name,'content_type',a.content_type,'byte_size',a.byte_size,'storage_path',a.storage_path,'created_at',a.created_at) order by a.created_at) from public.xw365_attachments a where a.message_id=m.id),'[]'::jsonb),
    m.cc_profile_ids
  from public.xw365_messages m
  join public.profiles sender on sender.id=m.sender_profile_id
  join public.profiles recipient on recipient.id=m.recipient_profile_id
  left join public.xw365_message_state st on st.message_id=m.id and st.profile_id=current_profile
  where (
    (target_mailbox='inbox' and (m.recipient_profile_id=current_profile or current_profile=any(m.cc_profile_ids)) and m.recipient_deleted_at is null and coalesce(st.folder,'inbox')='inbox' and st.deleted_at is null)
    or (target_mailbox='sent' and m.sender_profile_id=current_profile and m.sender_deleted_at is null)
    or (target_mailbox in ('archive','spam','trash') and st.profile_id=current_profile and st.folder=target_mailbox and st.deleted_at is null)
    or (target_mailbox='starred' and st.profile_id=current_profile and st.is_starred and st.deleted_at is null)
  )
  order by m.sent_at desc limit 300;
end;
$function$;

revoke all on function public.xw365_list_mailbox(text) from public, anon;
grant execute on function public.xw365_list_mailbox(text) to authenticated;
