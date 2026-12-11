-- =========================================================
-- Game Tracker – update 3: tier lists + Game of the Year
-- Paste into Supabase → SQL Editor → Run (once).
-- =========================================================

-- Tier lists: name, tiers (name + color), which games are included (filters)
-- and where each game is placed.
create table if not exists public.tier_lists (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null,
  tiers       jsonb not null default '[]',   -- [{ "id": "...", "name": "S", "color": "#ff7f7f" }, ...]
  filters     jsonb not null default '{}',   -- { "statuses": [...], "platform": "...", ... }
  placements  jsonb not null default '{}',   -- { "<tier id>": ["<game id>", ...], ... }
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Game of the Year: one game per release year
create table if not exists public.goty_picks (
  user_id  uuid not null default auth.uid() references auth.users(id) on delete cascade,
  year     int not null,
  game_id  uuid not null references public.games(id) on delete cascade,
  primary key (user_id, year)
);

alter table public.tier_lists enable row level security;
alter table public.goty_picks enable row level security;

grant select, insert, update, delete on public.tier_lists to authenticated;
grant select, insert, update, delete on public.goty_picks to authenticated;
revoke all on public.tier_lists from anon;
revoke all on public.goty_picks from anon;

drop policy if exists "Own tier lists" on public.tier_lists;
drop policy if exists "Own GOTY picks" on public.goty_picks;

create policy "Own tier lists" on public.tier_lists for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Own GOTY picks" on public.goty_picks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

notify pgrst, 'reload schema';
