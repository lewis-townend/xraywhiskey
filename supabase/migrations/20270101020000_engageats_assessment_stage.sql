do $$
declare c record;
begin
  for c in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype='c'
      and conrelid in ('public.recruitment_applications'::regclass,'public.recruitment_application_history'::regclass)
      and pg_get_constraintdef(oid) ilike '%stage%'
  loop
    execute format('alter table %s drop constraint %I', c.tbl, c.conname);
  end loop;
end $$;
alter table public.recruitment_applications add constraint recruitment_applications_stage_check check (stage in ('submitted','cot_review','hr_review','assessment','interview','accepted','rejected'));
alter table public.recruitment_application_history add constraint recruitment_application_history_from_stage_check check (from_stage is null or from_stage in ('submitted','cot_review','hr_review','assessment','interview','accepted','rejected'));
alter table public.recruitment_application_history add constraint recruitment_application_history_to_stage_check check (to_stage in ('submitted','cot_review','hr_review','assessment','interview','accepted','rejected'));
create or replace function public.move_recruitment_application(application_id uuid, new_stage text, transition_note text default '')
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); current_stage text; allowed boolean := false;
begin
 if actor is null then raise exception 'Sign in to review applications.'; end if;
 select a.stage into current_stage from public.recruitment_applications a where a.id=application_id for update;
 if current_stage is null then raise exception 'Application not found.'; end if;
 if current_stage='submitted' and new_stage in ('cot_review','rejected') then allowed:=public.has_permission('cot.reviewer');
 elsif current_stage='cot_review' and new_stage in ('hr_review','rejected') then allowed:=public.has_permission('cot.reviewer');
 elsif current_stage='hr_review' and new_stage in ('assessment','rejected') then allowed:=public.has_permission('hr.reviewer');
 elsif current_stage='assessment' and new_stage in ('interview','rejected') then allowed:=public.has_permission('hr.reviewer');
 elsif current_stage='interview' and new_stage in ('accepted','rejected') then allowed:=public.has_permission('hr.reviewer'); end if;
 if not allowed then raise exception 'You are not authorised to make this application stage transition.'; end if;
 update public.recruitment_applications set stage=new_stage,updated_at=now(),closed_at=case when new_stage in ('accepted','rejected') then now() else null end where id=application_id;
 insert into public.recruitment_application_history(application_id,actor_profile_id,from_stage,to_stage,note) values(application_id,actor,current_stage,new_stage,trim(coalesce(transition_note,'')));
end; $$;
create or replace function public.submit_recruitment_assessment(target_application_id uuid, answers jsonb)
returns void language plpgsql security definer set search_path = ''
as $$
declare actor uuid := (select auth.uid()); applicant uuid; current_stage text;
begin
 if actor is null then raise exception 'Sign in to submit your assessment.'; end if;
 if jsonb_typeof(coalesce(answers,'{}'::jsonb)) <> 'object' or jsonb_object_length(coalesce(answers,'{}'::jsonb)) < 1 then raise exception 'Complete the assessment before submitting.'; end if;
 if exists(select 1 from jsonb_each_text(answers) a where char_length(trim(a.value)) < 1 or char_length(a.value)>5000) then raise exception 'Every assessment question needs an answer of 1 to 5000 characters.'; end if;
 select a.applicant_profile_id,a.stage into applicant,current_stage from public.recruitment_applications a where a.id=target_application_id for update;
 if applicant is null or applicant<>actor then raise exception 'Application not found.'; end if;
 if current_stage<>'assessment' then raise exception 'This application is not currently at the assessment stage.'; end if;
 update public.recruitment_applications set application_data=application_data || jsonb_build_object('assessment_answers',coalesce(answers,'{}'::jsonb)),updated_at=now() where id=target_application_id;
 insert into public.recruitment_application_history(application_id,actor_profile_id,from_stage,to_stage,note) values(target_application_id,actor,'assessment','assessment','Applicant submitted their assessment answers.');
end; $$;
revoke all on function public.submit_recruitment_assessment(uuid,jsonb) from public,anon;
grant execute on function public.submit_recruitment_assessment(uuid,jsonb) to authenticated;