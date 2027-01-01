create or replace function public.notify_cot_reviewers_on_submission()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
declare reviewer record;
begin
  if tg_op = 'INSERT' or old.stage is distinct from new.stage then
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
  end if;
  return new;
end;
$$;

drop trigger if exists recruitment_application_notify_cot_reviewers on public.recruitment_applications;
create trigger recruitment_application_notify_cot_reviewers
after insert or update of stage on public.recruitment_applications
for each row
when (new.stage = 'submitted')
execute function public.notify_cot_reviewers_on_submission();
