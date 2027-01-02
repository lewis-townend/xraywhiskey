
create or replace function public.nichexw365_guard_cps_outcome()
returns trigger language plpgsql set search_path=public
as $$
begin
 if new.cps_outcome is distinct from old.cps_outcome
    or new.cps_outcome_reason is distinct from old.cps_outcome_reason then
   if not coalesce(public.has_permission('cps.prosecutor'),false) then
     raise exception 'The cps.prosecutor permission is required to change a CPS outcome.';
   end if;
   if length(trim(new.cps_outcome_reason)) < 5 then
     raise exception 'A reason is required when recording a CPS outcome.';
   end if;
 end if;
 return new;
end $$;
drop trigger if exists nichexw365_cps_outcome_guard on public.nichexw365_crimes;
create trigger nichexw365_cps_outcome_guard before update on public.nichexw365_crimes
for each row execute function public.nichexw365_guard_cps_outcome();
