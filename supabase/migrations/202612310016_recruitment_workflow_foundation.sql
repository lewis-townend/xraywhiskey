-- Recruitment workflow foundation: application stages, comments and immutable history.
create table if not exists public.recruitment_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_profile_id uuid not null references public.profiles(id) on delete restrict,
  application_data jsonb not null default '{}'::jsonb check (jsonb_typeof(application_data) = 'object'),
  stage text not null default 'submitted' check (stage in ('submitted','cot_review','hr_review','interview','accepted','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz
);
create index if not exists recruitment_applications_applicant_created_idx on public.recruitment_applications(applicant_profile_id, created_at desc);
create index if not exists recruitment_applications_stage_created_idx on public.recruitment_applications(stage, created_at desc);

create table if not exists public.recruitment_application_comments (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.recruitment_applications(id) on delete cascade,
  author_profile_id uuid not null references public.profiles(id) on delete restrict,
  visibility text not null check (visibility in ('public','hr_private')),
  comment text not null check (char_length(trim(comment)) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index if not exists recruitment_application_comments_app_created_idx on public.recruitment_application_comments(application_id, created_at);

create table if not exists public.recruitment_application_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.recruitment_applications(id) on delete cascade,
  actor_profile_id uuid references public.profiles(id) on delete set null,
  from_stage text check (from_stage is null or from_stage in ('submitted','cot_review','hr_review','interview','accepted','rejected')),
  to_stage text not null check (to_stage in ('submitted','cot_review','hr_review','interview','accepted','rejected')),
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists recruitment_application_history_app_created_idx on public.recruitment_application_history(application_id, created_at);

alter table public.recruitment_applications enable row level security;
alter table public.recruitment_application_comments enable row level security;
alter table public.recruitment_application_history enable row level security;
revoke all on public.recruitment_applications from anon, authenticated;
revoke all on public.recruitment_application_comments from anon, authenticated;
revoke all on public.recruitment_application_history from anon, authenticated;

create or replace function public.submit_recruitment_application(application_data jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare new_id uuid; actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in before submitting an application.'; end if;
  if not public.has_permission('applicant') then raise exception 'Your account is not currently eligible to submit an application.'; end if;
  if jsonb_typeof(coalesce(application_data, '{}'::jsonb)) <> 'object' then raise exception 'Application details must be an object.'; end if;
  if exists(select 1 from public.recruitment_applications a where a.applicant_profile_id = actor and a.stage not in ('accepted','rejected')) then
    raise exception 'You already have an application being reviewed.';
  end if;
  insert into public.recruitment_applications(applicant_profile_id, application_data)
  values(actor, coalesce(application_data, '{}'::jsonb)) returning id into new_id;
  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values(new_id, actor, null, 'submitted', 'Application submitted.');
  return new_id;
end;
$$;

create or replace function public.list_recruitment_applications()
returns table(id uuid, applicant_profile_id uuid, applicant_name text, application_data jsonb, stage text, created_at timestamptz, updated_at timestamptz, closed_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid());
begin
  if actor is null then raise exception 'Sign in to view applications.'; end if;
  if not (public.has_permission('cot.reviewer') or public.has_permission('hr.reviewer') or public.has_permission('web.dev') or public.has_permission('super.admin')) then
    return query select a.id, a.applicant_profile_id, coalesce(p.display_name,'Applicant'), a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at from public.recruitment_applications a left join public.profiles p on p.id = a.applicant_profile_id where a.applicant_profile_id = actor order by a.created_at desc;
  else
    return query select a.id, a.applicant_profile_id, coalesce(p.display_name,'Applicant'), a.application_data, a.stage, a.created_at, a.updated_at, a.closed_at from public.recruitment_applications a left join public.profiles p on p.id = a.applicant_profile_id order by a.created_at desc;
  end if;
end;
$$;

create or replace function public.move_recruitment_application(application_id uuid, new_stage text, transition_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); current_stage text; allowed boolean := false;
begin
  if actor is null then raise exception 'Sign in to review applications.'; end if;
  select a.stage into current_stage from public.recruitment_applications a where a.id = application_id for update;
  if current_stage is null then raise exception 'Application not found.'; end if;
  if current_stage = 'submitted' and new_stage in ('cot_review','rejected') then
    allowed := public.has_permission('cot.reviewer');
  elsif current_stage = 'cot_review' and new_stage in ('hr_review','rejected') then
    allowed := public.has_permission('cot.reviewer');
  elsif current_stage = 'hr_review' and new_stage in ('interview','rejected') then
    allowed := public.has_permission('hr.reviewer');
  elsif current_stage = 'interview' and new_stage in ('accepted','rejected') then
    allowed := public.has_permission('hr.reviewer');
  end if;
  if not allowed then raise exception 'You are not authorised to make this application stage transition.'; end if;
  update public.recruitment_applications set stage = new_stage, updated_at = now(),
    closed_at = case when new_stage in ('accepted','rejected') then now() else null end
  where id = application_id;
  insert into public.recruitment_application_history(application_id, actor_profile_id, from_stage, to_stage, note)
  values(application_id, actor, current_stage, new_stage, trim(coalesce(transition_note,'')));
end;
$$;

create or replace function public.add_recruitment_application_comment(application_id uuid, comment_text text, comment_visibility text default 'public')
returns uuid language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); applicant_id uuid; new_comment_id uuid;
begin
  if actor is null then raise exception 'Sign in to comment.'; end if;
  if char_length(trim(coalesce(comment_text,''))) not between 1 and 5000 then raise exception 'Comments must be between 1 and 5000 characters.'; end if;
  select a.applicant_profile_id into applicant_id from public.recruitment_applications a where a.id = application_id;
  if applicant_id is null then raise exception 'Application not found.'; end if;
  if comment_visibility = 'hr_private' then
    if not (public.has_permission('hr.reviewer') or public.has_permission('cot.reviewer') or public.has_permission('web.dev')) then raise exception 'Only HR and COT reviewers can add private comments.'; end if;
  elsif comment_visibility = 'public' then
    if actor <> applicant_id and not (public.has_permission('hr.reviewer') or public.has_permission('cot.reviewer') or public.has_permission('web.dev')) then raise exception 'You cannot comment on this application.'; end if;
  else
    raise exception 'Invalid comment visibility.';
  end if;
  insert into public.recruitment_application_comments(application_id, author_profile_id, visibility, comment)
  values(application_id, actor, comment_visibility, trim(comment_text)) returning id into new_comment_id;
  return new_comment_id;
end;
$$;

create or replace function public.list_recruitment_application_comments(target_application_id uuid)
returns table(id uuid, author_profile_id uuid, author_name text, visibility text, comment text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); applicant_id uuid;
begin
  if actor is null then raise exception 'Sign in to view comments.'; end if;
  select a.applicant_profile_id into applicant_id from public.recruitment_applications a where a.id = application_id;
  if applicant_id is null then raise exception 'Application not found.'; end if;
  if actor <> applicant_id and not (public.has_permission('hr.reviewer') or public.has_permission('cot.reviewer') or public.has_permission('web.dev') or public.has_permission('super.admin')) then
    raise exception 'You cannot view this application.';
  end if;
  return query select c.id, c.author_profile_id, coalesce(p.display_name,'Former account'), c.visibility, c.comment, c.created_at
    from public.recruitment_application_comments c left join public.profiles p on p.id = c.author_profile_id
    where c.application_id = target_application_id
      and (c.visibility = 'public' or actor <> applicant_id)
    order by c.created_at;
end;
$$;

create or replace function public.list_recruitment_application_history(target_application_id uuid)
returns table(id uuid, actor_profile_id uuid, actor_name text, from_stage text, to_stage text, note text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); applicant_id uuid;
begin
  if actor is null then raise exception 'Sign in to view application history.'; end if;
  select a.applicant_profile_id into applicant_id from public.recruitment_applications a where a.id = application_id;
  if applicant_id is null then raise exception 'Application not found.'; end if;
  if actor <> applicant_id and not (public.has_permission('hr.reviewer') or public.has_permission('cot.reviewer') or public.has_permission('web.dev') or public.has_permission('super.admin')) then raise exception 'You cannot view this application.'; end if;
  return query select h.id, h.actor_profile_id, coalesce(p.display_name,'Former account'), h.from_stage, h.to_stage, h.note, h.created_at
    from public.recruitment_application_history h left join public.profiles p on p.id = h.actor_profile_id
    where h.application_id = target_application_id order by h.created_at;
end;
$$;

revoke all on function public.submit_recruitment_application(jsonb) from public, anon;
revoke all on function public.list_recruitment_applications() from public, anon;
revoke all on function public.move_recruitment_application(uuid,text,text) from public, anon;
revoke all on function public.add_recruitment_application_comment(uuid,text,text) from public, anon;
revoke all on function public.list_recruitment_application_comments(uuid) from public, anon;
revoke all on function public.list_recruitment_application_history(uuid) from public, anon;
grant execute on function public.submit_recruitment_application(jsonb) to authenticated;
grant execute on function public.list_recruitment_applications() to authenticated;
grant execute on function public.move_recruitment_application(uuid,text,text) to authenticated;
grant execute on function public.add_recruitment_application_comment(uuid,text,text) to authenticated;
grant execute on function public.list_recruitment_application_comments(uuid) to authenticated;
grant execute on function public.list_recruitment_application_history(uuid) to authenticated;