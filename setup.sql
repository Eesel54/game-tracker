-- =========================================================
-- Game Tracker – database setup
-- Paste this whole file into Supabase → SQL Editor → Run.
-- Safe to run again (it skips things that already exist).
-- =========================================================

-- 1) The games table
create table if not exists public.games (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title       text not null,
  edition     text,
  developer   text,
  platform    text,
  year        int,
  status      text,
  playtime    numeric,
  all_achievements boolean not null default false,
  rating      numeric check (rating is null or (rating >= 0 and rating <= 10)),
  pros        text,
  cons        text,
  notes       text,
  cover       text,
  igdb_id     bigint,
  theme_video text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- 2) Only logged-in users get access, and only to their own games
alter table public.games enable row level security;

grant select, insert, update, delete on public.games to authenticated;
revoke all on public.games from anon;

drop policy if exists "Own games: read"   on public.games;
drop policy if exists "Own games: add"    on public.games;
drop policy if exists "Own games: change" on public.games;
drop policy if exists "Own games: delete" on public.games;

create policy "Own games: read"   on public.games for select to authenticated using (user_id = auth.uid());
create policy "Own games: add"    on public.games for insert to authenticated with check (user_id = auth.uid());
create policy "Own games: change" on public.games for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Own games: delete" on public.games for delete to authenticated using (user_id = auth.uid());

-- 3) Storage for uploaded cover images
--    (images are viewable by link, like any game cover online; only you can upload/delete)
insert into storage.buckets (id, name, public)
values ('covers', 'covers', true)
on conflict (id) do nothing;

drop policy if exists "Covers: upload own" on storage.objects;
drop policy if exists "Covers: change own" on storage.objects;
drop policy if exists "Covers: delete own" on storage.objects;

create policy "Covers: upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Covers: change own" on storage.objects for update to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Covers: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'covers' and (storage.foldername(name))[1] = auth.uid()::text);
