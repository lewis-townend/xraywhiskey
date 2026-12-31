-- Member privacy requests: data access and erasure requests.
create table if not exists public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  request_type text not null check (request_type in ('access','erasure')),
  details text not null default '' check (length(details) <= 2000),
  status text not null default 'submitted' check (status in ('submitted','under_review','completed','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists privacy_requests_profile_created_idx
  on public.privacy_requests(profile_id, created_at desc);
alter table public.privacy_requests enable row level security;

drop policy if exists "Members can view own privacy requests" on public.privacy_requests;
create policy "Members can view own privacy requests"
on public.privacy_requests for select to authenticated
using (profile_id = (select auth.uid()) or public.has_permission('members.read'));

create or replace function public.submit_privacy_request(request_type text, details text default '')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare request_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'You must be signed in to submit a privacy request.';
  end if;
  if request_type not in ('access','erasure') then
    raise exception 'Unsupported privacy request type.';
  end if;
  if length(coalesce(details,'')) > 2000 then
    raise exception 'Additional details must be 2000 characters or fewer.';
  end if;
  insert into public.privacy_requests(profile_id,request_type,details)
  values ((select auth.uid()),request_type,coalesce(details,''))
  returning id into request_id;
  return request_id;
end;
$$;
grant execute on function public.submit_privacy_request(text,text) to authenticated;

create or replace function public.update_privacy_request_status(request_id uuid, new_status text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if not public.has_permission('members.read') then
    raise exception 'You do not have permission to manage privacy requests.';
  end if;
  if new_status not in ('submitted','under_review','completed','declined') then
    raise exception 'Unsupported request status.';
  end if;
  update public.privacy_requests
  set status = new_status, updated_at = now()
  where id = request_id;
  if not found then raise exception 'Privacy request not found.'; end if;
end;
$$;
grant execute on function public.update_privacy_request_status(uuid,text) to authenticated;
