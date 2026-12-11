# Game Tracker

Personal game tracker (Backloggd-style) with password login.
Data lives in Supabase (database + cover images), the page itself is just `index.html`.

## Files
- `index.html` – the site
- `setup.sql` – database setup, run once in Supabase → SQL Editor
- `supabase/functions/igdb/index.ts` – IGDB search (auto-fill by game name)

## Setup
1. Supabase → SQL Editor → paste `setup.sql` → Run
2. Supabase → Authentication → Users → Add user → Create new user (your email + the password for the site, tick "Auto Confirm User")
3. Supabase → Authentication → Sign In / Providers → turn OFF "Allow new users to sign up"
4. In `index.html`, set `OWNER_EMAIL` to that email
5. Open `index.html` in the browser and log in
