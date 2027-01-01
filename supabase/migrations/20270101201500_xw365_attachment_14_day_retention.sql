drop policy if exists "XW365 participants can download attachments" on storage.objects;
create policy "XW365 participants can download attachments" on storage.objects for select to authenticated
using (bucket_id='xw365-attachments' and exists (
 select 1 from public.xw365_attachments a join public.xw365_messages m on m.id=a.message_id
 where a.storage_path=name and a.created_at > now()-interval '14 days'
 and (m.sender_profile_id=(select auth.uid()) or m.recipient_profile_id=(select auth.uid()) or (select auth.uid())=any(m.cc_profile_ids))
));
drop function if exists public.xw365_list_mailbox(text);
create function public.xw365_list_mailbox(target_mailbox text default 'inbox')
returns table(id uuid,sender_profile_id uuid,recipient_profile_id uuid,sender_name text,sender_email text,recipient_name text,recipient_email text,subject text,body text,sent_at timestamptz,read_at timestamptz,mailbox text,is_cc boolean,is_starred boolean,attachments jsonb,cc_profile_ids uuid[])
language plpgsql stable security definer set search_path=''
as $$
declare current_profile uuid:=auth.uid();
begin
 if current_profile is null then raise exception 'Sign in to use XW365.'; end if;
 if target_mailbox not in('inbox','sent','archive','spam','trash','starred') then raise exception 'Unknown mailbox.'; end if;
 return query select m.id,m.sender_profile_id,m.recipient_profile_id,
 coalesce(nullif(sender.display_name,''),'WYRP Member'),
 coalesce(sender.internal_email,'xw'||substr(replace(sender.id::text,'-',''),1,12)||'@xw365.internal'),
 coalesce(nullif(recipient.display_name,''),'WYRP Member'),
 coalesce(recipient.internal_email,'xw'||substr(replace(recipient.id::text,'-',''),1,12)||'@xw365.internal'),
 m.subject,m.body,m.sent_at,m.read_at,target_mailbox,
 (target_mailbox='inbox' and current_profile=any(m.cc_profile_ids)),coalesce(st.is_starred,false),
 coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'file_name',a.file_name,'content_type',a.content_type,'byte_size',a.byte_size,'storage_path',a.storage_path,'created_at',a.created_at) order by a.created_at) from public.xw365_attachments a where a.message_id=m.id),'[]'::jsonb),
 m.cc_profile_ids
 from public.xw365_messages m join public.profiles sender on sender.id=m.sender_profile_id
 join public.profiles recipient on recipient.id=m.recipient_profile_id
 left join public.xw365_message_state st on st.message_id=m.id and st.profile_id=current_profile
 where ((target_mailbox='inbox' and (m.recipient_profile_id=current_profile or current_profile=any(m.cc_profile_ids)) and m.recipient_deleted_at is null and coalesce(st.folder,'inbox')='inbox')
 or (target_mailbox='sent' and m.sender_profile_id=current_profile and m.sender_deleted_at is null)
 or (target_mailbox in('archive','spam','trash') and st.profile_id=current_profile and st.folder=target_mailbox)
 or (target_mailbox='starred' and st.profile_id=current_profile and st.is_starred))
 order by m.sent_at desc limit 300;
end; $$;
revoke all on function public.xw365_list_mailbox(text) from public,anon;
grant execute on function public.xw365_list_mailbox(text) to authenticated;
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='xw365_attachment_cleanup_secret') then
  perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'xw365_attachment_cleanup_secret','Authenticates the scheduled XW365 attachment retention job.');
 end if;
end $$;
create or replace function public.xw365_get_cleanup_secret()
returns text language sql security definer set search_path=''
as $$ select decrypted_secret from vault.decrypted_secrets where name='xw365_attachment_cleanup_secret' limit 1; $$;
revoke all on function public.xw365_get_cleanup_secret() from public,anon,authenticated;
grant execute on function public.xw365_get_cleanup_secret() to service_role;
select cron.unschedule(jobid) from cron.job where jobname='xw365-attachment-retention';
select cron.schedule('xw365-attachment-retention','23 * * * *',$job$
 select net.http_post(url:='https://ogazoqutffdmpqplhggl.supabase.co/functions/v1/xw365-cleanup-attachments',
 headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',(select decrypted_secret from vault.decrypted_secrets where name='xw365_attachment_cleanup_secret')),
 body:='{}'::jsonb,timeout_milliseconds:=10000);
$job$);
select cron.unschedule(jobid) from cron.job where jobname='xw365-retention-history-cleanup';
select cron.schedule('xw365-retention-history-cleanup','0 4 * * 0',$job$
 delete from cron.job_run_details where jobid in(select jobid from cron.job where jobname in('xw365-attachment-retention','xw365-retention-history-cleanup'))
 and end_time < now()-interval '14 days';
$job$);
