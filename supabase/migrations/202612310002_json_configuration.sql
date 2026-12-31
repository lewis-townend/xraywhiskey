-- JSON-driven WYRP community configuration (merge import)
create table if not exists public.services (
  id text primary key check (length(id) between 1 and 80),
  name text not null,
  abbreviation text not null
);
create table if not exists public.divisions (
  id text primary key check (length(id) between 1 and 80),
  name text not null,
  abbreviation text not null,
  service_id text references public.services(id) on update cascade
);
create table if not exists public.user_groups (
  id text primary key check (length(id) between 1 and 80),
  name text not null,
  abbreviation text not null
);
create table if not exists public.training_groups (
  id text primary key check (length(id) between 1 and 80),
  name text not null,
  abbreviation text not null
);
alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists email text,
  add column if not exists roblox_id text,
  add column if not exists discord_id text,
  add column if not exists service_id text references public.services(id),
  add column if not exists division_id text references public.divisions(id),
  add column if not exists last_online timestamptz,
  add column if not exists civ_score integer not null default 0;
update public.profiles p set email = u.email
from auth.users u where u.id = p.id and p.email is null;

create table if not exists public.user_group_permissions (
  user_group_id text not null references public.user_groups(id) on delete cascade,
  permission_id uuid not null references public.permissions(id) on delete cascade,
  primary key (user_group_id, permission_id)
);
create table if not exists public.profile_user_groups (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  user_group_id text not null references public.user_groups(id) on delete cascade,
  primary key (profile_id, user_group_id)
);
create table if not exists public.profile_training_groups (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  training_group_id text not null references public.training_groups(id) on delete cascade,
  primary key (profile_id, training_group_id)
);

insert into public.permissions(permission_key, description)
values ('configuration.manage', 'Import and export community configuration')
on conflict (permission_key) do nothing;
insert into public.rank_permissions(rank_id, permission_id)
select r.id, p.id from public.ranks r cross join public.permissions p
where r.name = 'OWNER' and p.permission_key = 'configuration.manage'
on conflict do nothing;

create or replace function public.sync_profile_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;
drop trigger if exists sync_profile_email_after_auth_insert on auth.users;
create trigger sync_profile_email_after_auth_insert
after insert on auth.users
for each row execute procedure public.sync_profile_email();

drop trigger if exists sync_profile_email_after_auth_update on auth.users;
create trigger sync_profile_email_after_auth_update
after update of email on auth.users
for each row execute procedure public.sync_profile_email();

alter table public.services enable row level security;
alter table public.divisions enable row level security;
alter table public.user_groups enable row level security;
alter table public.training_groups enable row level security;
alter table public.user_group_permissions enable row level security;
alter table public.profile_user_groups enable row level security;
alter table public.profile_training_groups enable row level security;

do $$
declare t text;
begin
  foreach t in array array['services','divisions','user_groups','training_groups','user_group_permissions','profile_user_groups','profile_training_groups'] loop
    execute format('drop policy if exists "Authenticated configuration read" on public.%I', t);
    execute format('create policy "Authenticated configuration read" on public.%I for select to authenticated using (public.has_permission(''configuration.manage'') or public.has_permission(''members.read''))', t);
  end loop;
end $$;

drop policy if exists "Members and admins can view profiles" on public.profiles;
create policy "Members and admins can view profiles" on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.has_permission('members.read') or public.has_permission('configuration.manage'));

create or replace function public.has_permission(required_permission text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles pr
    join public.ranks r on r.id = pr.rank_id
    left join public.rank_permissions rp on rp.rank_id = r.id
    left join public.permissions p on p.id = rp.permission_id
    where pr.id = (select auth.uid())
      and (r.name = 'WEBDEV' or p.permission_key = required_permission)
  ) or exists (
    select 1
    from public.profile_user_groups pug
    join public.user_group_permissions ugp on ugp.user_group_id = pug.user_group_id
    join public.permissions p on p.id = ugp.permission_id
    where pug.profile_id = (select auth.uid())
      and p.permission_key = required_permission
  );
$$;

create or replace function public.export_community_config()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare result jsonb;
begin
  if not (public.has_permission('configuration.manage') or public.has_permission('members.read')) then
    raise exception 'You do not have permission to export community configuration.';
  end if;
  select jsonb_build_object(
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

create or replace function public.import_community_config(config jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare item jsonb; member_id uuid; group_id text; permission_key text; permission_uuid uuid; processed jsonb := '{}'::jsonb; counts jsonb := '{}'::jsonb;
begin
  if not public.has_permission('configuration.manage') then
    raise exception 'You do not have permission to import community configuration.';
  end if;
  if jsonb_typeof(config) <> 'object' then raise exception 'Configuration must be a JSON object.'; end if;

  for item in select value from jsonb_array_elements(coalesce(config->'Services','[]'::jsonb)) loop
    if nullif(item->>'ID','') is null or nullif(item->>'Name','') is null or nullif(item->>'Abbreviation','') is null then raise exception 'Each Service needs ID, Name and Abbreviation.'; end if;
    insert into public.services(id,name,abbreviation) values(item->>'ID',item->>'Name',item->>'Abbreviation')
    on conflict(id) do update set name=excluded.name,abbreviation=excluded.abbreviation;
  end loop;
  for item in select value from jsonb_array_elements(coalesce(config->'Divisions','[]'::jsonb)) loop
    if nullif(item->>'ID','') is null or nullif(item->>'Name','') is null or nullif(item->>'Abbreviation','') is null then raise exception 'Each Division needs ID, Name and Abbreviation.'; end if;
    if nullif(item->>'ServiceID','') is not null and not exists(select 1 from public.services where id=item->>'ServiceID') then raise exception 'Division references an unknown ServiceID.'; end if;
    insert into public.divisions(id,name,abbreviation,service_id) values(item->>'ID',item->>'Name',item->>'Abbreviation',nullif(item->>'ServiceID',''))
    on conflict(id) do update set name=excluded.name,abbreviation=excluded.abbreviation,service_id=excluded.service_id;
  end loop;
  for item in select value from jsonb_array_elements(coalesce(config->'UserGroups','[]'::jsonb)) loop
    if nullif(item->>'ID','') is null or nullif(item->>'Name','') is null or nullif(item->>'Abbreviation','') is null then raise exception 'Each UserGroup needs ID, Name and Abbreviation.'; end if;
    insert into public.user_groups(id,name,abbreviation) values(item->>'ID',item->>'Name',item->>'Abbreviation')
    on conflict(id) do update set name=excluded.name,abbreviation=excluded.abbreviation;
    if item ? 'Permissions' then
      delete from public.user_group_permissions where user_group_id=item->>'ID';
      for permission_key in select jsonb_array_elements_text(item->'Permissions') loop
        select id into permission_uuid from public.permissions where permissions.permission_key=permission_key;
        if permission_uuid is null then raise exception 'Unknown permission key: %', permission_key; end if;
        insert into public.user_group_permissions(user_group_id,permission_id) values(item->>'ID',permission_uuid);
      end loop;
    end if;
  end loop;
  for item in select value from jsonb_array_elements(coalesce(config->'TrainingGroups','[]'::jsonb)) loop
    if nullif(item->>'ID','') is null or nullif(item->>'Name','') is null or nullif(item->>'Abbreviation','') is null then raise exception 'Each TrainingGroup needs ID, Name and Abbreviation.'; end if;
    insert into public.training_groups(id,name,abbreviation) values(item->>'ID',item->>'Name',item->>'Abbreviation')
    on conflict(id) do update set name=excluded.name,abbreviation=excluded.abbreviation;
  end loop;

  for item in select value from jsonb_array_elements(coalesce(config->'Members','[]'::jsonb)) loop
    if nullif(item->>'Email','') is null then raise exception 'Each Member needs an Email to match an existing account.'; end if;
    select id into member_id from auth.users where lower(email)=lower(item->>'Email');
    if member_id is null then raise exception 'No existing account found for member email: %', item->>'Email'; end if;
    if exists(select 1 from public.profiles p join public.ranks r on r.id=p.rank_id where p.id=member_id and r.name='WEBDEV') then
      raise exception 'The protected WEBDEV account cannot be changed by JSON import.';
    end if;
    if nullif(item->>'ServiceID','') is not null and not exists(select 1 from public.services where id=item->>'ServiceID') then raise exception 'Member references an unknown ServiceID.'; end if;
    if nullif(item->>'DivisionID','') is not null and not exists(select 1 from public.divisions where id=item->>'DivisionID') then raise exception 'Member references an unknown DivisionID.'; end if;
    update public.profiles set
      first_name=coalesce(item->>'FirstName',first_name), last_name=coalesce(item->>'LastName',last_name),
      email=lower(item->>'Email'), roblox_id=coalesce(item->>'RobloxID',roblox_id), discord_id=coalesce(item->>'DiscordID',discord_id),
      service_id=case when item ? 'ServiceID' then nullif(item->>'ServiceID','') else service_id end,
      division_id=case when item ? 'DivisionID' then nullif(item->>'DivisionID','') else division_id end,
      last_online=case when item ? 'LastOnline' then nullif(item->>'LastOnline','')::timestamptz else last_online end,
      civ_score=case when item ? 'CivScore' then (item->>'CivScore')::integer else civ_score end
    where id=member_id;
    if item ? 'UserGroups' then
      delete from public.profile_user_groups where profile_id=member_id;
      for group_id in select jsonb_array_elements_text(item->'UserGroups') loop
        if not exists(select 1 from public.user_groups where id=group_id) then raise exception 'Member references unknown UserGroup: %',group_id; end if;
        insert into public.profile_user_groups(profile_id,user_group_id) values(member_id,group_id);
      end loop;
    end if;
    if item ? 'TrainingGroups' then
      delete from public.profile_training_groups where profile_id=member_id;
      for group_id in select jsonb_array_elements_text(item->'TrainingGroups') loop
        if not exists(select 1 from public.training_groups where id=group_id) then raise exception 'Member references unknown TrainingGroup: %',group_id; end if;
        insert into public.profile_training_groups(profile_id,training_group_id) values(member_id,group_id);
      end loop;
    end if;
  end loop;
  return jsonb_build_object('success',true,'message','Configuration merged successfully. Records not present in the file were left unchanged.');
end;
$$;

grant execute on function public.export_community_config() to authenticated;
grant execute on function public.import_community_config(jsonb) to authenticated;
