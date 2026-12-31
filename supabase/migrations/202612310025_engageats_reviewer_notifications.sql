alter table public.recruitment_notifications
  drop constraint if exists recruitment_notifications_notification_type_check;

alter table public.recruitment_notifications
  add constraint recruitment_notifications_notification_type_check
  check (notification_type = any (array[
    'stage_update'::text,
    'public_comment'::text,
    'interview_update'::text,
    'reviewer_action'::text
  ]));

create or replace function public.profile_has_recruitment_permission(
  target_profile_id uuid,
  required_permission text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select
    exists (
      select 1
      from public.protected_account_permissions pap
      where pap.profile_id = target_profile_id
        and pap.permission_key = 'web.dev'
    )
    or (
      exists (
        select 1
        from public.protected_account_permissions pap
        where pap.profile_id = target_profile_id
          and pap.permission_key = 'super.admin'
      )
      and required_permission not in (
        'permission.create', 'permission.edit', 'permission.delete', 'web.dev', 'super.admin'
      )
    )
    or exists (
      select 1
      from public.profiles p
      join public.ranks r on r.id = p.rank_id
      join public.rank_permissions rp on rp.rank_id = r.id
      join public.permissions perm on perm.id = rp.permission_id
      where p.id = target_profile_id
        and perm.permission_key = required_permission
    )
    or exists (
      select 1
      from public.profile_user_groups pug
      join public.user_group_permissions ugp on ugp.user_group_id = pug.user_group_id
      join public.permissions perm on perm.id = ugp.permission_id
      where pug.profile_id = target_profile_id
        and perm.permission_key = required_permission
    );
$function$;

revoke all on function public.profile_has_recruitment_permission(uuid, text) from public, anon, authenticated;

create or replace function public.notify_cot_reviewers_on_submission()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $function$
declare
  reviewer record;
begin
  for reviewer in
    select p.id
    from public.profiles p
    where public.profile_has_recruitment_permission(p.id, 'cot.reviewer')
  loop
    insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
    values (
      reviewer.id,
      new.id,
      'reviewer_action',
      'New application awaiting COT review',
      'A new Engageats application has been submitted and is awaiting Chief Officer Team review.'
    );
  end loop;
  return new;
end;
$function$;

drop trigger if exists recruitment_application_notify_cot_reviewers on public.recruitment_applications;
create trigger recruitment_application_notify_cot_reviewers
after insert on public.recruitment_applications
for each row
when (new.stage = 'submitted')
execute function public.notify_cot_reviewers_on_submission();

create or replace function public.notify_hr_reviewers_on_hr_stage()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $function$
declare
  reviewer record;
begin
  for reviewer in
    select p.id
    from public.profiles p
    where public.profile_has_recruitment_permission(p.id, 'hr.reviewer')
  loop
    insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
    values (
      reviewer.id,
      new.id,
      'reviewer_action',
      'Application awaiting HR review',
      'An Engageats application has been forwarded by the Chief Officer Team and is awaiting HR review.'
    );
  end loop;
  return new;
end;
$function$;

drop trigger if exists recruitment_application_notify_hr_reviewers on public.recruitment_applications;
create trigger recruitment_application_notify_hr_reviewers
after update of stage on public.recruitment_applications
for each row
when (new.stage = 'hr_review' and old.stage is distinct from new.stage)
execute function public.notify_hr_reviewers_on_hr_stage();

create or replace function public.notify_recruitment_applicant_comment()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $function$
declare
  target_applicant uuid;
  target_stage text;
  reviewer record;
  required_permission text;
begin
  if new.visibility = 'public' then
    select applicant_profile_id, stage
      into target_applicant, target_stage
    from public.recruitment_applications
    where id = new.application_id;

    if target_applicant is not null and new.author_profile_id <> target_applicant then
      insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
      values (
        target_applicant, new.application_id, 'public_comment',
        'New recruitment team message',
        'The recruitment team has added a message to your application.'
      );
    elsif target_applicant is not null and new.author_profile_id = target_applicant then
      required_permission := case
        when target_stage in ('submitted', 'cot_review') then 'cot.reviewer'
        when target_stage in ('hr_review', 'interview') then 'hr.reviewer'
        else null
      end;

      if required_permission is not null then
        for reviewer in
          select p.id
          from public.profiles p
          where public.profile_has_recruitment_permission(p.id, required_permission)
        loop
          insert into public.recruitment_notifications(profile_id, application_id, notification_type, title, message)
          values (
            reviewer.id,
            new.application_id,
            'reviewer_action',
            'Applicant sent a message',
            'An applicant has added a public message to an application in your review queue.'
          );
        end loop;
      end if;
    end if;
  end if;
  return new;
end;
$function$;
