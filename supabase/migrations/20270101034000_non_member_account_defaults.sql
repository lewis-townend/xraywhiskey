alter table public.ranks disable trigger protect_rank_hierarchy_before_write;
insert into public.ranks (name, sort_id, description, is_system, discord_member_rank_id, discord_public_rank_id, roblox_permission_level)
select 'Non Member', 12, 'A community account holder who has not yet been accepted as a member.', true, '', '', 0
where not exists (select 1 from public.ranks where lower(name) = 'non member');
alter table public.ranks enable trigger protect_rank_hierarchy_before_write;

alter table public.profiles disable trigger protect_profile_rank_before_update;
update public.profiles p set rank_id = r.id
from public.ranks r
where lower(r.name) = 'non member'
  and exists (select 1 from public.ranks old_rank where old_rank.id = p.rank_id and lower(old_rank.name) = 'student officer');
alter table public.profiles enable trigger protect_profile_rank_before_update;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare assigned_rank uuid; account_email text;
begin
  account_email := lower(coalesce(new.email, ''));
  select id into assigned_rank from public.ranks
  where name = case when account_email = 'lewis.s.townend@icloud.com' then 'Web Developer' else 'Non Member' end;
  insert into public.profiles (id, display_name, rank_id)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Community account'), assigned_rank);
  return new;
end;
$$;
