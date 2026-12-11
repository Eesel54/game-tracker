-- =========================================================
-- Game Tracker – update 2: DLCs
-- Paste into Supabase → SQL Editor → Run (once).
-- =========================================================

create table if not exists public.dlcs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  game_id     uuid not null references public.games(id) on delete cascade,  -- deleted together with its game
  name        text not null,
  done        boolean not null default true,
  notes       text,
  igdb_id     bigint,
  created_at  timestamptz not null default now()
);

alter table public.dlcs enable row level security;

grant select, insert, update, delete on public.dlcs to authenticated;
revoke all on public.dlcs from anon;

drop policy if exists "Own DLCs: read"   on public.dlcs;
drop policy if exists "Own DLCs: add"    on public.dlcs;
drop policy if exists "Own DLCs: change" on public.dlcs;
drop policy if exists "Own DLCs: delete" on public.dlcs;

create policy "Own DLCs: read"   on public.dlcs for select to authenticated using (user_id = auth.uid());
create policy "Own DLCs: add"    on public.dlcs for insert to authenticated with check (user_id = auth.uid());
create policy "Own DLCs: change" on public.dlcs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Own DLCs: delete" on public.dlcs for delete to authenticated using (user_id = auth.uid());

notify pgrst, 'reload schema';
