alter table public.ranks add column if not exists abbreviation text not null default '';

update public.ranks set abbreviation = case name
  when 'Web Developer' then 'WD'
  when 'Chief Constable' then 'CC'
  when 'Deputy Chief Constable' then 'DCC'
  when 'Assistant Chief Constable' then 'ACC'
  when 'Chief Superintendent' then 'Ch Supt'
  when 'Superintendent' then 'Supt'
  when 'Chief Inspector' then 'Ch Insp'
  when 'Inspector' then 'Insp'
  when 'Civilian Manager' then 'CM'
  when 'Sergeant' then 'Sgt'
  when 'Police Constable' then 'PC'
  when 'Probationary Police Constable' then 'Prob PC'
  when 'Civilian' then 'Civ'
  when 'Student Officer' then 'SO'
  when 'Non Member' then 'NM'
  else abbreviation
end
where abbreviation = '';

comment on column public.ranks.abbreviation is 'British policing/community rank abbreviation, editable in Hornbill.';
