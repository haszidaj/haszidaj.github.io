// Uruchamia się sam na GitHubie. Pobiera dane filmów i zapisuje je do dane.json.
// Bez klucza czyta publiczne strony YouTube. Z sekretem YT_API_KEY używa oficjalnego API.
import { readFile, writeFile } from "node:fs/promises";
import { czytajPrace } from "../parser.mjs";

const KLUCZ = process.env.YT_API_KEY;
const ADRES = (process.env.ADRES_STRONY || "").replace(/\/$/, "");
const YT = "https://www.youtube.com";

async function pobierz(url, typ = "text") {
  try {
    const r = await fetch(url, {
      headers: { "accept-language": "pl,en;q=0.8", "user-agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(20000),
    });
    return r.ok ? await r[typ]() : null;
  } catch {
    return null;
  }
}

const bezEncji = (s) => s?.replace(/&amp;/g, "&");
const niepuste = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

const kanaly = new Map();
function kanalZeStrony(url) {
  if (!kanaly.has(url)) {
    kanaly.set(url, (async () => {
      const html = (await pobierz(url)) || "";
      const id = html.match(/"externalId":"(UC[\w-]{22})"/)?.[1]
        || html.match(/youtube\.com\/channel\/(UC[\w-]{22})/)?.[1];
      const rss = id && (await pobierz(`${YT}/feeds/videos.xml?channel_id=${id}`));
      const daty = {};
      for (const wpis of (rss || "").split("<entry>").slice(1)) {
        const film = wpis.match(/<yt:videoId>([\w-]{11})</)?.[1];
        const data = wpis.match(/<published>([^<]+)</)?.[1];
        if (film && data) daty[film] = data;
      }
      return { avatar: bezEncji(html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]), daty };
    })());
  }
  return kanaly.get(url);
}

async function filmZeStrony(id) {
  const film = `${YT}/watch?v=${id}`;
  const [info, html] = await Promise.all([
    pobierz(`${YT}/oembed?format=json&url=${encodeURIComponent(film)}`, "json"),
    pobierz(film),
  ]);
  const kanal = info?.author_url ? await kanalZeStrony(info.author_url) : null;
  return niepuste({
    tytul: info?.title,
    kanal: info?.author_name,
    kanalUrl: info?.author_url,
    avatar: kanal?.avatar,
    data: html?.match(/"publishDate":"([^"]+)"/)?.[1]
      || html?.match(/itemprop="datePublished" content="([^"]+)"/)?.[1]
      || kanal?.daty[id],
  });
}

const api = (co, parametry) =>
  pobierz(`https://www.googleapis.com/youtube/v3/${co}?${new URLSearchParams({ part: "snippet", key: KLUCZ, ...parametry })}`, "json");
const avatarZApi = (k, rozmiar = "medium") => (k?.snippet.thumbnails[rozmiar] || k?.snippet.thumbnails.default)?.url;

async function filmyZApi(ids) {
  const wynik = {};
  for (let i = 0; i < ids.length; i += 50) {
    const filmy = (await api("videos", { id: ids.slice(i, i + 50).join(",") }))?.items || [];
    if (!filmy.length) continue;
    const idKanalow = [...new Set(filmy.map((f) => f.snippet.channelId))].join(",");
    const lista = (await api("channels", { id: idKanalow, maxResults: 50 }))?.items || [];
    const avatary = new Map(lista.map((k) => [k.id, avatarZApi(k)]));
    for (const { id, snippet: s } of filmy) {
      wynik[id] = niepuste({
        tytul: s.title,
        kanal: s.channelTitle,
        kanalUrl: `${YT}/channel/${s.channelId}`,
        avatar: avatary.get(s.channelId),
        data: s.publishedAt,
      });
    }
  }
  return wynik;
}

const { ustawienia, sekcje, bledy } = czytajPrace(await readFile("prace.txt", "utf8"));
for (const b of bledy) console.log(`::warning file=prace.txt::${b}`);

// To, co strona już wie, zostaje, gdy YouTube akurat nie odpowie.
const stare = (ADRES && (await pobierz(`${ADRES}/dane.json`, "json"))) || {};
const ids = [...new Set(Object.values(sekcje).flat().map((p) => p.id))];
const zApi = KLUCZ ? await filmyZApi(ids) : {};
if (KLUCZ && ids.length && !Object.keys(zApi).length) {
  console.log("::warning::YT_API_KEY nie zadziałał, próbuję bez klucza.");
}

const filmy = {};
for (const id of ids) {
  filmy[id] = { ...stare.filmy?.[id], ...(zApi[id] || (await filmZeStrony(id))) };
  const brak = ["tytul", "kanal", "avatar", "data"].filter((p) => !filmy[id][p]);
  console.log(brak.length ? `::warning::${id}: brak ${brak.join(", ")}` : `${id}: ${filmy[id].tytul}`);
}

let avatar;
if (/^https:\/\/(www\.)?youtube\.com\//.test(ustawienia.kanal || "")) {
  const nazwa = ustawienia.kanal.match(/@([^/?\s]+)/)?.[1];
  if (KLUCZ && nazwa) {
    avatar = avatarZApi((await api("channels", { forHandle: decodeURIComponent(nazwa) }))?.items?.[0], "high");
  }
  avatar ||= (await kanalZeStrony(ustawienia.kanal)).avatar;
  if (!avatar && stare.kanal === ustawienia.kanal) avatar = stare.avatar;
  if (!avatar) console.log("::warning::Nie udało się pobrać avatara Twojego kanału.");
}

await writeFile("dane.json", JSON.stringify({ kanal: ustawienia.kanal, avatar, filmy }, null, 2));
