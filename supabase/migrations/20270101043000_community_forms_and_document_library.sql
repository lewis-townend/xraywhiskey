-- Community forms and document library with folder-level and item-level access rules.
create schema if not exists private;

insert into public.permissions(permission_key, description)
values ('forms_documents.manage', 'Create and manage community forms, folders and documents')
on conflict (permission_key) do update set description = excluded.description;

create table if not exists public.community_library_folders (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  parent_id uuid references public.community_library_folders(id) on delete cascade,
  visibility text not null default 'community' check (visibility in ('community','restricted')),
  allowed_rank_ids uuid[] not null default '{}',
  allowed_user_group_ids text[] not null default '{}',
  allowed_training_group_ids text[] not null default '{}',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.community_library_items (
  id uuid primary key default gen_random_uuid(),
  folder_id uuid references public.community_library_folders(id) on delete set null,
  item_type text not null check (item_type in ('form','document')),
  title text not null check (length(trim(title)) between 1 and 160),
  description text not null default '',
  visibility text not null default 'community' check (visibility in ('community','restricted')),
  allowed_rank_ids uuid[] not null default '{}',
  allowed_user_group_ids text[] not null default '{}',
  allowed_training_group_ids text[] not null default '{}',
  form_fields jsonb not null default '[]'::jsonb,
  published_url text,
  is_published boolean not null default true,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_library_item_payload check (
    (item_type = 'form' and jsonb_typeof(form_fields) = 'array' and published_url is null)
    or
    (item_type = 'document' and published_url ~ '^https://docs[.]google[.]com/document/d/.+/pub([?].*)?$')
  )
);

create table if not exists public.community_library_submissions (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.community_library_items(id) on delete cascade,
  applicant_profile_id uuid not null references public.profiles(id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  submitted_at timestamptz not null default now()
);

create index if not exists community_library_items_folder_idx on public.community_library_items(folder_id);
create index if not exists community_library_items_type_idx on public.community_library_items(item_type, is_published);
create index if not exists community_library_submissions_item_idx on public.community_library_submissions(item_id, submitted_at desc);
create index if not exists community_library_submissions_owner_idx on public.community_library_submissions(applicant_profile_id, submitted_at desc);

create or replace function private.can_access_library_audience(
  p_visibility text,
  p_rank_ids uuid[],
  p_user_group_ids text[],
  p_training_group_ids text[]
) returns boolean
language sql stable security definer set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and exists (
      select 1
      from public.profiles p
      join public.ranks r on r.id = p.rank_id
      where p.id = (select auth.uid())
        and r.name <> 'Non Member'
    )
    and (
      public.has_permission('forms_documents.manage')
      or p_visibility = 'community'
      or (
        p_visibility = 'restricted'
        and (
          exists (
            select 1 from public.profiles p
            where p.id = (select auth.uid()) and p.rank_id = any(coalesce(p_rank_ids, '{}'::uuid[]))
          )
          or exists (
            select 1 from public.profile_user_groups g
            where g.profile_id = (select auth.uid()) and g.user_group_id = any(coalesce(p_user_group_ids, '{}'::text[]))
          )
          or exists (
            select 1 from public.profile_training_groups g
            where g.profile_id = (select auth.uid()) and g.training_group_id = any(coalesce(p_training_group_ids, '{}'::text[]))
          )
        )
      )
    );
$$;

create or replace function private.can_access_library_folder(p_folder_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_folder_id is null or exists (
    select 1 from public.community_library_folders f
    where f.id = p_folder_id
      and private.can_access_library_audience(f.visibility, f.allowed_rank_ids, f.allowed_user_group_ids, f.allowed_training_group_ids)
  );
$$;

create or replace function private.can_access_library_item(p_item_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.community_library_items i
    where i.id = p_item_id
      and i.is_published
      and private.can_access_library_audience(i.visibility, i.allowed_rank_ids, i.allowed_user_group_ids, i.allowed_training_group_ids)
      and private.can_access_library_folder(i.folder_id)
  );
$$;

revoke all on function private.can_access_library_audience(text,uuid[],text[],text[]) from public, anon;
revoke all on function private.can_access_library_folder(uuid) from public, anon;
revoke all on function private.can_access_library_item(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.can_access_library_audience(text,uuid[],text[],text[]) to authenticated;
grant execute on function private.can_access_library_folder(uuid) to authenticated;
grant execute on function private.can_access_library_item(uuid) to authenticated;

alter table public.community_library_folders enable row level security;
alter table public.community_library_items enable row level security;
alter table public.community_library_submissions enable row level security;

revoke all on public.community_library_folders, public.community_library_items, public.community_library_submissions from anon, authenticated;
grant select, insert, update, delete on public.community_library_folders, public.community_library_items to authenticated;
grant select, insert on public.community_library_submissions to authenticated;

create policy "Members can view accessible library folders"
on public.community_library_folders for select to authenticated
using (private.can_access_library_audience(visibility, allowed_rank_ids, allowed_user_group_ids, allowed_training_group_ids));

create policy "Library managers can create folders"
on public.community_library_folders for insert to authenticated
with check (public.has_permission('forms_documents.manage') and created_by = (select auth.uid()));

create policy "Library managers can update folders"
on public.community_library_folders for update to authenticated
using (public.has_permission('forms_documents.manage'))
with check (public.has_permission('forms_documents.manage'));

create policy "Library managers can delete folders"
on public.community_library_folders for delete to authenticated
using (public.has_permission('forms_documents.manage'));

create policy "Members can view accessible published library items"
on public.community_library_items for select to authenticated
using (private.can_access_library_item(id));

create policy "Library managers can create items"
on public.community_library_items for insert to authenticated
with check (public.has_permission('forms_documents.manage') and created_by = (select auth.uid()));

create policy "Library managers can update items"
on public.community_library_items for update to authenticated
using (public.has_permission('forms_documents.manage'))
with check (public.has_permission('forms_documents.manage'));

create policy "Library managers can delete items"
on public.community_library_items for delete to authenticated
using (public.has_permission('forms_documents.manage'));

create policy "Applicants can view their own library submissions"
on public.community_library_submissions for select to authenticated
using (applicant_profile_id = (select auth.uid()) or public.has_permission('forms_documents.manage'));

create policy "Members can submit accessible published forms"
on public.community_library_submissions for insert to authenticated
with check (
  applicant_profile_id = (select auth.uid())
  and exists (
    select 1 from public.community_library_items i
    where i.id = item_id and i.item_type = 'form'
      and private.can_access_library_item(i.id)
  )
);

