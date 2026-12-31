-- WYRP rank hierarchy and external platform identifiers.
-- Existing sort IDs are now ordering values, not unique identifiers: civilian/police
-- branches intentionally share levels 8 and 11.

alter table public.ranks
  add column if not exists discord_member_rank_id text not null default '',
  add column if not exists discord_public_rank_id text not null default '',
  add column if not exists roblox_permission_level integer not null default 0;

alter table public.ranks drop constraint if exists ranks_sort_id_key;

-- Preserve the existing privileged rank and its permission assignments.
update public.ranks set name = 'Web Developer', sort_id = 0, is_system = true
where name = 'WEBDEV';

update public.ranks set name = 'Chief Constable', sort_id = 1, is_system = true
where name = 'OWNER';

-- Existing generic members become Student Officers; new registrations use the same rank.
update public.ranks set name = 'Student Officer', sort_id = 11, is_system = true
where name = 'MEMBER';

insert into public.ranks (name, sort_id, description, is_system)
values
  ('Deputy Chief Constable', 2, 'Deputy head of West Yorkshire Roleplay.', true),
  ('Assistant Chief Constable', 3, 'Assistant chief command rank.', true),
  ('Chief Superintendent', 4, 'Senior operational command rank.', true),
  ('Superintendent', 5, 'Senior operational leadership rank.', true),
  ('Chief Inspector', 6, 'Senior inspector rank.', true),
  ('Inspector', 7, 'Inspector rank.', true),
  ('Sergeant', 8, 'Police supervisory rank.', true),
  ('Civilian Manager', 8, 'Management rank for the civilian department.', true),
  ('Police Constable', 9, 'Attested police constable.', true),
  ('Probationary Police Constable', 10, 'Probationary police constable.', true),
  ('Civilian', 11, 'Civilian community member.', true)
on conflict (name) do update set
  sort_id = excluded.sort_id,
  description = excluded.description,
  is_system = true;

-- Rank IDs are now editable for all ranks except the protected Web Developer rank.
drop policy if exists "Admins can update custom ranks" on public.ranks;
create policy "Admins can update ranks except Web Developer"
on public.ranks for update to authenticated
using (public.has_permission('ranks.update') and name <> 'Web Developer')
with check (public.has_permission('ranks.update') and name <> 'Web Developer');

-- Web Developer remains the only unconditional permission holder.
create or replace function public.has_permission(required_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles pr
    join public.ranks r on r.id = pr.rank_id
    left join public.rank_permissions rp on rp.rank_id = r.id
    left join public.permissions p on p.id = rp.permission_id
    where pr.id = (select auth.uid())
      and (r.name = 'Web Developer' or p.permission_key = required_permission)
  ) or exists (
    select 1
    from public.profile_user_groups pug
    join public.user_group_permissions ugp on ugp.user_group_id = pug.user_group_id
    join public.permissions p on p.id = ugp.permission_id
    where pug.profile_id = (select auth.uid())
      and p.permission_key = required_permission
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  assigned_rank uuid;
  account_email text;
begin
  account_email := lower(coalesce(new.email, ''));
  select id into assigned_rank from public.ranks
  where name = case when account_email = 'lewis.s.townend@icloud.com' then 'Web Developer' else 'Student Officer' end;

  insert into public.profiles (id, display_name, rank_id)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), 'Member'),
    assigned_rank
  );
  return new;
end;
$$;

-- Keep the existing protected account on the Web Developer rank.
update public.profiles p
set rank_id = r.id
from public.ranks r
join auth.users u on lower(coalesce(u.email, '')) = 'lewis.s.townend@icloud.com'
where p.id = u.id and r.name = 'Web Developer';

-- Export the new rank integration fields in the community JSON configuration.
create or replace function public.export_community_config()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  if not (public.has_permission('configuration.manage') or public.has_permission('members.read')) then
    raise exception 'You do not have permission to export community configuration.';
  end if;
  select jsonb_build_object(
    'Ranks', coalesce((select jsonb_agg(jsonb_build_object(
      'Name', name, 'SortID', sort_id, 'Description', description,
      'DiscordMemberRankID', discord_member_rank_id,
      'DiscordPublicRankID', discord_public_rank_id,
      'RobloxPermissionLevel', roblox_permission_level
    ) order by sort_id, name) from public.ranks), '[]'::jsonb),
    'Services', coalesce((select jsonb_agg(jsonb_build_object('ID',id,'Name',name,'Abbreviation',abbreviation) order by id) from public.services), '[]'::jsonb),
    'Divisions', coalesce((select jsonb_agg(jsonb_build_object('ID',id,'Name',name,'Abbreviation',abbreviation,'ServiceID',service_id) order by id) from public.divisions), '[]'::jsonb),
    'UserGroups', coalesce((select jsonb_agg(jsonb_build_object('ID',g.id,'Name',g.name,'Abbreviation',g.abbreviation,'Permissions',coalesce((select jsonb_agg(p.permission_key order by p.permission_key) from public.user_group_permissions gp join public.permissions p on p.id=gp.permission_id where gp.user_group_id=g.id),'[]'::jsonb)) order by g.id) from public.user_groups g), '[]'::jsonb),
    'TrainingGroups', coalesce((select jsonb_agg(jsonb_build_object('ID',id,'Name',name,'Abbreviation',abbreviation) order by id) from public.training_groups), '[]'::jsonb),
    'Members', coalesce((select jsonb_agg(jsonb_build_object(
      'FirstName',p.first_name,'LastName',p.last_name,'Email',p.email,'RobloxID',p.roblox_id,'DiscordID',p.discord_id,
      'ServiceID',p.service_id,'DivisionID',p.division_id,
      'UserGroups',coalesce((select jsonb_agg(x.user_group_id order by x.user_group_id) from public.profile_user_groups x where x.profile_id=p.id),'[]'::jsonb),
      'TrainingGroups',coalesce((select jsonb_agg(x.training_group_id order by x.training_group_id) from public.profile_training_groups x where x.profile_id=p.id),'[]'::jsonb),
      'LastOnline',p.last_online,'CivScore',p.civ_score
    ) order by p.email) from public.profiles p where p.email is not null), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;


-- The earlier JSON import function protected the original WEBDEV rank by name.
-- Update that check to use the immutable top-level sort position after the rename.
do $$
declare function_sql text;
begin
  function_sql := pg_get_functiondef('public.import_community_config(jsonb)'::regprocedure);
  function_sql := replace(function_sql, 'r.name=''WEBDEV''', 'r.sort_id=0');
  function_sql := replace(function_sql, 'r.name = ''WEBDEV''', 'r.sort_id = 0');
  execute function_sql;
end;
$$;
