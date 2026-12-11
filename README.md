# Eesel's Ratings

My personal game tracker (like Backloggd), with ratings, pros/cons, notes, DLCs,
tier lists, Game of the Year picks and theme music.

- **Site:** GitHub Pages (`https://<github-name>.github.io/game-tracker/`)
- **Data:** Supabase (database, login, uploaded covers)
- **Game info:** IGDB (via Twitch), theme songs via YouTube
- **Cost:** free

---

## Files

| File | What it is |
|---|---|
| `index.html` | The whole site (HTML, CSS and JavaScript in one file) |
| `setup.sql` | Creates the games table + cover storage (first setup) |
| `update-1.sql` | Developer, 🏆 tick box, theme song, 0–10 ratings |
| `update-2.sql` | DLCs |
| `update-3.sql` | Tier lists + Game of the Year |
| `supabase/functions/igdb/index.ts` | Edge Function: IGDB search, DLC list, YouTube theme search |

---

## Everyday use

- **Publish changes:** PyCharm → `Ctrl+K` → **Commit and Push**. The site updates in 1–2 minutes
  (`Ctrl+F5` in the browser if it still looks old).
- **Test locally first:** open `index.html` with PyCharm's browser icon (top-right of the editor).
- **Backup:** press **Backup** on the site now and then and keep the file somewhere safe.
  **Restore** loads it back (adds/overwrites, never deletes). Covers are saved as links.
- **Keep Supabase awake:** free projects pause after ~1 week without use.
  If it pauses, you get an email; restore it from the Supabase dashboard (data is kept).

---

## Setting it up from scratch

Only needed if the project is ever rebuilt (new Supabase project, new computer, …).

### 1. Supabase project
1. supabase.com → new project (region Europe). Data API **on**, RLS on new tables **on**.
2. **SQL Editor** → run, in this order: `setup.sql`, `update-1.sql`, `update-2.sql`, `update-3.sql`.
3. **Authentication → Users → Add user → Create new user** (email + the site password, tick *Auto Confirm User*).
4. **Authentication → Sign In / Providers** → turn **off** *Allow new users to sign up*.
5. **Project Settings → API** → copy the **Project URL** and **publishable key**.

### 2. The page
At the top of the `<script>` in `index.html`, set:
- `SUPABASE_URL` – the Project URL
- `SUPABASE_KEY` – the publishable key (safe to be public)
- `OWNER_EMAIL` – the email of the user from step 1.3

### 3. IGDB + YouTube (auto-fill, DLC list, theme music)
1. **Twitch:** dev.twitch.tv/console → Register application
   (redirect URL `http://localhost`, category *Website Integration*, client type *Confidential*)
   → copy **Client ID** and create a **New Secret** (shown only once). Needs 2FA on the Twitch account.
2. **YouTube:** console.cloud.google.com → new project → enable **YouTube Data API v3**
   → Credentials → **API key** (optionally restrict it to YouTube Data API v3).
3. **Supabase → Edge Functions → Secrets:** add
   `TWITCH_CLIENT_ID`, `TWITCH_CLIENT_SECRET`, `YOUTUBE_API_KEY`.
4. **Supabase → Edge Functions → Deploy a new function** (editor), name **`igdb`**,
   paste `supabase/functions/igdb/index.ts` → Deploy.
   After changing that file, paste it in again and deploy.

⚠️ Never put the Twitch secret, YouTube key or Supabase *secret/service_role* key in `index.html` or on GitHub.

### 4. GitHub Pages
1. PyCharm → ☰ → **VCS / Git → Share Project on GitHub** (public repo; leave out `.idea`).
2. github.com → repo → **Settings → Pages** → *Deploy from a branch* → `main` / `(root)` → Save.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Could not find the '…' column … in the schema cache" | An `update-*.sql` wasn't run. Run it; if it was, run `notify pgrst, 'reload schema';` |
| IGDB search says "isn't set up yet" | Check the Edge Function is named `igdb`, deployed, and the Twitch secrets are set |
| Theme button finds nothing / wrong song | Check `YOUTUBE_API_KEY`; use **Wrong song? Change it** to paste a YouTube link |
| Theme won't play when opening the file directly | Open via PyCharm's browser icon or the live site |
| Site doesn't show latest changes | Commit and Push, wait a minute, then `Ctrl+F5` |
| Can't log in / everything empty | Supabase project may be paused – restore it in the dashboard |
