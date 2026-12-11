// =========================================================
// Supabase Edge Function named "igdb"
//
//   { query: "hollow knight" }                  -> list of games from IGDB
//   { action: "theme", title: "...", year: 2017 } -> YouTube video of the game's theme
//
// Secrets needed in Supabase (Edge Functions → Secrets):
//   TWITCH_CLIENT_ID, TWITCH_CLIENT_SECRET  (for IGDB)
//   YOUTUBE_API_KEY                         (for theme music)
// =========================================================

const CLIENT_ID = Deno.env.get("TWITCH_CLIENT_ID") ?? "";
const CLIENT_SECRET = Deno.env.get("TWITCH_CLIENT_SECRET") ?? "";
const YOUTUBE_KEY = Deno.env.get("YOUTUBE_API_KEY") ?? "";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

/* ---------- IGDB ---------- */
let token = "";
let tokenExpires = 0;

async function getToken(): Promise<string> {
  if (token && Date.now() < tokenExpires) return token;
  const url = `https://id.twitch.tv/oauth2/token?client_id=${CLIENT_ID}` +
              `&client_secret=${CLIENT_SECRET}&grant_type=client_credentials`;
  const res = await fetch(url, { method: "POST" });
  const data = await res.json();
  if (!data.access_token) throw new Error("Twitch login failed – check TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET");
  token = data.access_token;
  tokenExpires = Date.now() + (data.expires_in - 300) * 1000;
  return token;
}

async function searchGames(query: string) {
  const q = query.replace(/["\\;]/g, "").trim().slice(0, 100);
  if (q.length < 2) return [];

  const body =
    `search "${q}"; ` +
    `fields name, first_release_date, cover.image_id, platforms.abbreviation, platforms.name, ` +
    `involved_companies.developer, involved_companies.company.name; ` +
    `limit 12;`;

  const res = await fetch("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: {
      "Client-ID": CLIENT_ID,
      "Authorization": `Bearer ${await getToken()}`,
      "Accept": "application/json",
    },
    body,
  });
  if (!res.ok) throw new Error(`IGDB error ${res.status}: ${await res.text()}`);

  // deno-lint-ignore no-explicit-any
  const games: any[] = await res.json();
  return games.map((g) => ({
    igdbId: g.id,
    title: g.name,
    year: g.first_release_date ? new Date(g.first_release_date * 1000).getUTCFullYear() : null,
    cover: g.cover ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${g.cover.image_id}.jpg` : null,
    // deno-lint-ignore no-explicit-any
    platforms: (g.platforms ?? []).map((p: any) => p.abbreviation || p.name),
    developer: (g.involved_companies ?? [])
      // deno-lint-ignore no-explicit-any
      .filter((c: any) => c.developer && c.company)
      // deno-lint-ignore no-explicit-any
      .map((c: any) => c.company.name)
      .join(", ") || null,
  }));
}

/* ---------- YouTube theme search ---------- */

// Asks IGDB whether the game is a remake / remaster, so we can search for the right version
async function versionWord(igdbId: number | null): Promise<string> {
  if (!igdbId || !CLIENT_ID) return "";
  try {
    const res = await fetch("https://api.igdb.com/v4/games", {
      method: "POST",
      headers: { "Client-ID": CLIENT_ID, "Authorization": `Bearer ${await getToken()}` },
      body: `fields *; where id = ${Number(igdbId)};`,
    });
    const [g] = await res.json();
    // IGDB game type numbers: 8 = remake, 9 = remaster (newer field "game_type", older "category")
    const type = g?.game_type ?? g?.category;
    if (type === 8) return "Remake";
    if (type === 9) return "Remastered";
  } catch { /* not important – just search without it */ }
  return "";
}

async function findTheme(title: string, year: number | null, igdbId: number | null) {
  if (!YOUTUBE_KEY) throw new Error("YOUTUBE_API_KEY is not set");
  const version = await versionWord(igdbId);
  const q = `${title} ${version} ${year ?? ""} main theme OST`.replace(/\s+/g, " ").trim();
  const url = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=5" +
              `&videoEmbeddable=true&q=${encodeURIComponent(q)}&key=${YOUTUBE_KEY}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`YouTube error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  // deno-lint-ignore no-explicit-any
  const items: any[] = data.items ?? [];
  if (!items.length) return { videoId: null };

  // Give each result points; keep YouTube's order as the tie-breaker
  const scored = items.map((item, i) => {
    const t = String(item.snippet.title).toLowerCase();
    let score = -i * 0.5;
    if (version && t.includes(version.toLowerCase().slice(0, 6))) score += 3; // "remake" / "remast"
    if (!version && /remake|remaster/.test(t)) score -= 2; // original game → avoid remake songs
    if (year && t.includes(String(year))) score += 2;
    if (/theme|main menu|title screen|ost|soundtrack/.test(t)) score += 1;
    return { item, score };
  });
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].item;
  return { videoId: best.id.videoId, videoTitle: best.snippet.title, query: q };
}

/* ---------- DLC list for a game (story DLC + expansions, no cosmetics) ---------- */
const NOT_STORY = /\b(pack|costume|skin|outfit|weapon|soundtrack|ost|artbook|art book|bundle|bonus|deluxe|season pass|currency|booster|kit|cosmetic|upgrade|pre-?order|treasure|ticket|avatar|theme|wallpaper|mode|filter|bgm|edition|starter)\b/i;

async function findDlcs(igdbId: number) {
  const res = await fetch("https://api.igdb.com/v4/games", {
    method: "POST",
    headers: { "Client-ID": CLIENT_ID, "Authorization": `Bearer ${await getToken()}` },
    body: `fields dlcs.name, expansions.name, standalone_expansions.name; where id = ${Number(igdbId)};`,
  });
  if (!res.ok) throw new Error(`IGDB error ${res.status}: ${await res.text()}`);
  const [g] = await res.json();
  if (!g) return [];
  // deno-lint-ignore no-explicit-any
  const pick = (list: any[] | undefined, kind: string) =>
    (list ?? []).map((x) => ({ igdbId: x.id, name: x.name, kind }));
  const all = [
    ...pick(g.expansions, "Expansion"),
    ...pick(g.standalone_expansions, "Expansion"),
    ...pick(g.dlcs, "DLC").filter((x) => !NOT_STORY.test(x.name)),
  ];
  // remove duplicates by name
  const seen = new Set<string>();
  return all.filter((x) => !seen.has(x.name) && seen.add(x.name));
}

/* ---------- Request handler ---------- */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    if (body.action === "dlcs") {
      return json(await findDlcs(Number(body.igdbId)));
    }
    if (body.action === "theme") {
      return json(await findTheme(String(body.title ?? ""), body.year ?? null, body.igdbId ?? null));
    }
    return json(await searchGames(String(body.query ?? "")));
  } catch (err) {
    return json({ error: String(err) }, 500);
  }
});
