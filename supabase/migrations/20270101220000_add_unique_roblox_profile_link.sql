create unique index if not exists profiles_roblox_id_unique
on public.profiles (roblox_id)
where roblox_id is not null and btrim(roblox_id) <> '';
