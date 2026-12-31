-- WYRP news publishing: public and member-only articles, managed by Web Developer.
create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 160),
  description text not null check (char_length(trim(description)) between 3 and 500),
  cover_image_url text not null,
  body_markdown text not null default '',
  audience text not null default 'public' check (audience in ('public','members')),
  is_published boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.news_articles enable row level security;
drop policy if exists "Published news is readable" on public.news_articles;
create policy "Published news is readable" on public.news_articles
for select to anon, authenticated using (
  is_published and (
    audience='public' or (auth.uid() is not null and exists (
      select 1 from public.profiles p where p.id=auth.uid()
    ))
  )
);
drop policy if exists "Web Developer manages news" on public.news_articles;
create policy "Web Developer manages news" on public.news_articles
for all to authenticated
using (exists(select 1 from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=auth.uid() and r.name='Web Developer'))
with check (exists(select 1 from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=auth.uid() and r.name='Web Developer'));
grant select on public.news_articles to anon, authenticated;
grant insert, update, delete on public.news_articles to authenticated;
create index if not exists news_articles_published_created_idx on public.news_articles(is_published, audience, created_at desc);
