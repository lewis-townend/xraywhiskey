-- OWNER is the community's primary administrator and should manage shared resources.
insert into public.rank_permissions(rank_id, permission_id)
select r.id, p.id
from public.ranks r
cross join public.permissions p
where r.name = 'OWNER'
  and p.permission_key = 'forms_documents.manage'
on conflict do nothing;
