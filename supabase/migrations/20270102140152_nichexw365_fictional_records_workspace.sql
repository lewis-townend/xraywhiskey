create table if not exists public.nichexw365_people (
 id uuid primary key default gen_random_uuid(), created_by uuid not null references public.profiles(id) on delete restrict,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 display_name text not null, date_of_birth date, address text, notes text not null default ''
);
create table if not exists public.nichexw365_warning_markers (
 id uuid primary key default gen_random_uuid(), person_id uuid not null references public.nichexw365_people(id) on delete cascade,
 marker_code text not null check(marker_code in ('AI','CL','CO','DR','ES','XP','FI','PPO','SH','SU','WE','IM','IF','MH')),
 reason text not null check(length(trim(reason)) >= 5), added_by uuid not null references public.profiles(id) on delete restrict,
 created_at timestamptz not null default now(), removed_at timestamptz, removed_by uuid references public.profiles(id), removal_reason text
);
create table if not exists public.nichexw365_crimes (
 id uuid primary key default gen_random_uuid(), crime_reference text not null unique, crime_date date not null, location text not null default '',
 victim_person_id uuid references public.nichexw365_people(id), defendant_person_id uuid references public.nichexw365_people(id),
 officer_profile_id uuid references public.profiles(id), senior_investigating_officer_profile_id uuid references public.profiles(id),
 modus_operandi text not null default '', cps_outcome text not null default 'awaiting_review'
 check(cps_outcome in ('awaiting_review','charged_remanded','charged_bailed','no_further_action','other')),
 cps_outcome_reason text not null default '', created_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.nichexw365_incidents (
 id uuid primary key default gen_random_uuid(), incident_reference text not null unique, incident_date timestamptz not null,
 location text not null default '', victim_person_id uuid references public.nichexw365_people(id),
 defendant_person_id uuid references public.nichexw365_people(id), recording_officer_profile_id uuid references public.profiles(id),
 modus_operandi text not null default '', created_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
create table if not exists public.nichexw365_statements (
 id uuid primary key default gen_random_uuid(), incident_id uuid not null references public.nichexw365_incidents(id) on delete cascade,
 statement_text text not null, recorded_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
create table if not exists public.nichexw365_intelligence (
 id uuid primary key default gen_random_uuid(), intelligence_reference text not null unique, title text not null, details text not null,
 location text not null default '', person_id uuid references public.nichexw365_people(id),
 created_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
create table if not exists public.nichexw365_custody (
 id uuid primary key default gen_random_uuid(), custody_reference text not null unique, person_id uuid references public.nichexw365_people(id),
 incident_id uuid references public.nichexw365_incidents(id), custody_date timestamptz not null default now(),
 location text not null default '', notes text not null default '', created_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
create table if not exists public.nichexw365_evidence (
 id uuid primary key default gen_random_uuid(), evidence_reference text not null unique, crime_id uuid references public.nichexw365_crimes(id),
 incident_id uuid references public.nichexw365_incidents(id), person_id uuid references public.nichexw365_people(id),
 description text not null, storage_path text, created_by uuid not null references public.profiles(id), created_at timestamptz not null default now()
);
create table if not exists public.nichexw365_record_links (
 id uuid primary key default gen_random_uuid(), source_type text not null check(source_type in ('crime','incident','intelligence','custody','evidence')),
 source_id uuid not null, target_type text not null check(target_type in ('crime','incident','intelligence','custody','evidence')),
 target_id uuid not null, created_by uuid not null references public.profiles(id), created_at timestamptz not null default now(),
 unique(source_type,source_id,target_type,target_id)
);
do $$
declare t text;
begin
 foreach t in array array['nichexw365_people','nichexw365_warning_markers','nichexw365_crimes','nichexw365_incidents','nichexw365_statements','nichexw365_intelligence','nichexw365_custody','nichexw365_evidence','nichexw365_record_links'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('drop policy if exists nichexw365_authenticated_all on public.%I',t);
  execute format('create policy nichexw365_authenticated_all on public.%I for all to authenticated using (auth.uid() is not null) with check (auth.uid() is not null)',t);
  execute format('grant select,insert,update,delete on public.%I to authenticated',t);
 end loop;
end $$;