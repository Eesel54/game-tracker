-- =========================================================
-- Game Tracker – update 1
-- Paste into Supabase → SQL Editor → Run (once).
--  * adds: developer, all_achievements (tick box), theme_video (YouTube song)
--  * rating 0–5 becomes 0–10 (old 0 = "not rated" becomes Unrated)
--  * status "finished" becomes "completed"
--  * removes: date finished, achievement counters
-- =========================================================

alter table public.games add column if not exists developer text;
alter table public.games add column if not exists all_achievements boolean not null default false;
alter table public.games add column if not exists theme_video text;

do $$
begin
  -- only run the conversion if the old columns still exist (so running twice is safe)
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'games' and column_name = 'ach_total') then
    update public.games set all_achievements = true
      where ach_total > 0 and ach_done >= ach_total;
    update public.games set rating = case when rating is null or rating = 0 then null else rating * 2 end;
    alter table public.games drop column ach_done;
    alter table public.games drop column ach_total;
    alter table public.games drop column if exists finished;
  end if;
end $$;

update public.games set status = 'completed' where status = 'finished';

alter table public.games drop constraint if exists rating_range;
alter table public.games add constraint rating_range check (rating is null or (rating >= 0 and rating <= 10));
