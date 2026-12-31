-- Fix application lookup parameter references in comments and history RPCs.
-- Safe to run after migrations 016 and 017.

create or replace function public.list_recruitment_application_comments(target_application_id uuid)
returns table(id uuid, author_profile_id uuid, author_name text, visibility text, comment text, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); applicant_id uuid;
begin
  if actor is null then raise exception 'Sign in to view comments.'; end if;
  select a.applicant_profile_id into applicant_id
  from public.recruitment_applications a
  where a.id = target_application_id;

  if applicant_id is null then raise exception 'Application not found.'; end if;
  if actor <> applicant_id and not (
    public.has_permission('hr.reviewer')
    or public.has_permission('cot.reviewer')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    raise exception 'You cannot view this application.';
  end if;

  return query
    select c.id, c.author_profile_id,
           coalesce(p.display_name, 'Former account'),
           c.visibility, c.comment, c.created_at
    from public.recruitment_application_comments c
    left join public.profiles p on p.id = c.author_profile_id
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
  select a.applicant_profile_id into applicant_id
  from public.recruitment_applications a
  where a.id = target_application_id;

  if applicant_id is null then raise exception 'Application not found.'; end if;
  if actor <> applicant_id and not (
    public.has_permission('hr.reviewer')
    or public.has_permission('cot.reviewer')
    or public.has_permission('web.dev')
    or public.has_permission('super.admin')
  ) then
    raise exception 'You cannot view this application.';
  end if;

  return query
    select h.id, h.actor_profile_id,
           coalesce(p.display_name, 'Former account'),
           h.from_stage, h.to_stage, h.note, h.created_at
    from public.recruitment_application_history h
    left join public.profiles p on p.id = h.actor_profile_id
    where h.application_id = target_application_id
    order by h.created_at;
end;
$$;

revoke all on function public.list_recruitment_application_comments(uuid) from public, anon;
revoke all on function public.list_recruitment_application_history(uuid) from public, anon;
grant execute on function public.list_recruitment_application_comments(uuid) to authenticated;
grant execute on function public.list_recruitment_application_history(uuid) to authenticated;
