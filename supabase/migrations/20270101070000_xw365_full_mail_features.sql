-- XW365 mailbox state, drafts, and private attachment storage.
create table if not exists public.xw365_message_state (
 message_id uuid not null references public.xw365_messages(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 is_starred boolean not null default false,
 folder text not null default 'inbox' check(folder in('inbox','archive','spam','trash')),
 primary key(message_id,profile_id)
);
alter table public.xw365_message_state enable row level security;
drop policy if exists "Users manage their own XW365 message state" on public.xw365_message_state;
create policy "Users manage their own XW365 message state" on public.xw365_message_state for all to authenticated using(profile_id=(select auth.uid())) with check(profile_id=(select auth.uid()));
grant select,insert,update,delete on public.xw365_message_state to authenticated;

create table if not exists public.xw365_drafts (
 id uuid primary key default gen_random_uuid(), profile_id uuid not null references public.profiles(id) on delete cascade,
 recipient_profile_id uuid references public.profiles(id) on delete set null, cc_profile_ids uuid[] not null default '{}',
 subject text not null default '', body text not null default '', updated_at timestamptz not null default now()
);
alter table public.xw365_drafts enable row level security;
drop policy if exists "Users manage their own XW365 drafts" on public.xw365_drafts;
create policy "Users manage their own XW365 drafts" on public.xw365_drafts for all to authenticated using(profile_id=(select auth.uid())) with check(profile_id=(select auth.uid()));
grant select,insert,update,delete on public.xw365_drafts to authenticated;

create table if not exists public.xw365_attachments (
 id uuid primary key default gen_random_uuid(), message_id uuid not null references public.xw365_messages(id) on delete cascade,
 file_name text not null, content_type text not null default 'application/octet-stream',
 byte_size bigint not null check(byte_size between 1 and 10485760), storage_path text not null unique, created_at timestamptz not null default now()
);
alter table public.xw365_attachments enable row level security;
drop policy if exists "Participants can view XW365 attachments" on public.xw365_attachments;
create policy "Participants can view XW365 attachments" on public.xw365_attachments for select to authenticated using(exists(select 1 from public.xw365_messages m where m.id=message_id and (m.sender_profile_id=(select auth.uid()) or m.recipient_profile_id=(select auth.uid()) or (select auth.uid())=any(m.cc_profile_ids))));
drop policy if exists "Sender can register XW365 attachments" on public.xw365_attachments;
create policy "Sender can register XW365 attachments" on public.xw365_attachments for insert to authenticated with check(exists(select 1 from public.xw365_messages m where m.id=message_id and m.sender_profile_id=(select auth.uid())) and split_part(storage_path,'/',1)=(select auth.uid())::text);
grant select,insert on public.xw365_attachments to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('xw365-attachments','xw365-attachments',false,10485760,array['application/pdf','image/png','image/jpeg','image/gif','image/webp','text/plain','application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']) on conflict(id) do update set public=false,file_size_limit=10485760,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "XW365 participants can download attachments" on storage.objects;
create policy "XW365 participants can download attachments" on storage.objects for select to authenticated using(bucket_id='xw365-attachments' and exists(select 1 from public.xw365_attachments a join public.xw365_messages m on m.id=a.message_id where a.storage_path=name and (m.sender_profile_id=(select auth.uid()) or m.recipient_profile_id=(select auth.uid()) or (select auth.uid())=any(m.cc_profile_ids))));
drop policy if exists "XW365 sender uploads attachments" on storage.objects;
create policy "XW365 sender uploads attachments" on storage.objects for insert to authenticated with check(bucket_id='xw365-attachments' and split_part(name,'/',1)=(select auth.uid())::text);

drop function if exists public.xw365_list_mailbox(text);
create function public.xw365_list_mailbox(target_mailbox text default 'inbox') returns table(id uuid,sender_profile_id uuid,recipient_profile_id uuid,sender_name text,sender_email text,recipient_name text,recipient_email text,subject text,body text,sent_at timestamptz,read_at timestamptz,mailbox text,is_cc boolean,is_starred boolean,attachments jsonb) language plpgsql stable security definer set search_path='' as $$
declare current_profile uuid:=auth.uid();
begin
 if current_profile is null then raise exception 'Sign in to use XW365.'; end if;
 if target_mailbox not in('inbox','sent','archive','spam','trash','starred') then raise exception 'Unknown mailbox.'; end if;
 return query select m.id,m.sender_profile_id,m.recipient_profile_id,coalesce(nullif(sender.display_name,''),'WYRP Member'),coalesce(sender.internal_email,'xw'||substr(replace(sender.id::text,'-',''),1,12)||'@xw365.internal'),coalesce(nullif(recipient.display_name,''),'WYRP Member'),coalesce(recipient.internal_email,'xw'||substr(replace(recipient.id::text,'-',''),1,12)||'@xw365.internal'),m.subject,m.body,m.sent_at,m.read_at,target_mailbox,(target_mailbox='inbox' and current_profile=any(m.cc_profile_ids)),coalesce(st.is_starred,false),coalesce((select jsonb_agg(jsonb_build_object('id',a.id,'file_name',a.file_name,'content_type',a.content_type,'byte_size',a.byte_size,'storage_path',a.storage_path) order by a.created_at) from public.xw365_attachments a where a.message_id=m.id),'[]'::jsonb)
 from public.xw365_messages m join public.profiles sender on sender.id=m.sender_profile_id join public.profiles recipient on recipient.id=m.recipient_profile_id left join public.xw365_message_state st on st.message_id=m.id and st.profile_id=current_profile
 where ((target_mailbox='inbox' and (m.recipient_profile_id=current_profile or current_profile=any(m.cc_profile_ids)) and m.recipient_deleted_at is null and coalesce(st.folder,'inbox')='inbox') or (target_mailbox='sent' and m.sender_profile_id=current_profile and m.sender_deleted_at is null) or (target_mailbox in('archive','spam','trash') and st.profile_id=current_profile and st.folder=target_mailbox) or (target_mailbox='starred' and st.profile_id=current_profile and st.is_starred))
 order by m.sent_at desc limit 300;
end; $$;
revoke all on function public.xw365_list_mailbox(text) from public,anon;
grant execute on function public.xw365_list_mailbox(text) to authenticated;

create or replace function public.xw365_update_message_state(target_message_id uuid,target_folder text default null,target_starred boolean default null,target_read boolean default null) returns void language plpgsql security definer set search_path='' as $$
declare p uuid:=auth.uid(); m public.xw365_messages%rowtype;
begin
 if p is null then raise exception 'Sign in to use XW365.'; end if;
 select * into m from public.xw365_messages where id=target_message_id and (sender_profile_id=p or recipient_profile_id=p or p=any(cc_profile_ids));
 if not found then raise exception 'Message not found.'; end if;
 if target_folder is not null and target_folder not in('inbox','archive','spam','trash') then raise exception 'Invalid folder.'; end if;
 insert into public.xw365_message_state(message_id,profile_id,folder,is_starred) values(target_message_id,p,coalesce(target_folder,'inbox'),coalesce(target_starred,false)) on conflict(message_id,profile_id) do update set folder=coalesce(target_folder,xw365_message_state.folder),is_starred=coalesce(target_starred,xw365_message_state.is_starred);
 if target_read is not null and (m.recipient_profile_id=p or p=any(m.cc_profile_ids)) then update public.xw365_messages set read_at=case when target_read then now() else null end where id=target_message_id; end if;
end; $$;
revoke all on function public.xw365_update_message_state(uuid,text,boolean,boolean) from public,anon;
grant execute on function public.xw365_update_message_state(uuid,text,boolean,boolean) to authenticated;
