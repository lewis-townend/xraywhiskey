create table if not exists public.epnb_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled note' check (char_length(title) between 1 and 160),
  content text not null default '',
  category text not null default 'General' check (char_length(category) between 1 and 60),
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists epnb_notes_owner_updated_idx on public.epnb_notes(user_id, updated_at desc);
alter table public.epnb_notes enable row level security;
revoke all on table public.epnb_notes from anon, authenticated;
grant select, insert, update, delete on table public.epnb_notes to authenticated;
create policy "Members read their own ePNB notes" on public.epnb_notes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Members create their own ePNB notes" on public.epnb_notes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Members update their own ePNB notes" on public.epnb_notes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Members delete their own ePNB notes" on public.epnb_notes for delete to authenticated using ((select auth.uid()) = user_id);
