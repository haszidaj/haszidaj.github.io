// Uruchamia się sam na GitHubie. Zbiera dane filmów oraz plików mp4 i gif i zapisuje je do dane.json.
// Bez klucza czyta publiczne strony YouTube. Z sekretem YT_API_KEY używa oficjalnego API.
import { readFile, readdir, writeFile } from "node:fs/promises";
import { basename } from "node:path";
import { czytajPrace } from "../parser.mjs";

const KLUCZ = process.env.YT_API_KEY;
const ADRES = (process.env.ADRES_STRONY || "").replace(/\/$/, "");
const REPO = process.env.GITHUB_REPOSITORY;
const YT = "https://www.youtube.com";

async function pobierz(url, typ = "text") {
  try {
    const r = await fetch(url, {
      headers: { "accept-language": "en", "user-agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(20000),
    });
    return r.ok ? await r[typ]() : null;
  } catch {
    return null;
  }
}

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
      const avatar = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
      return { avatar: avatar?.replace(/&amp;/g, "&"), daty };
    })());
  }
  return kanaly.get(url);
}

const MIESIACE = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
// YouTube często ukrywa przed serwerami dokładną datę, ale zostawia ją w opisie, np. "Oct 16, 2026".
function dataZeStrony(html) {
  if (!html) return;
  const iso = html.match(/"publishDate":"(\d{4}-\d\d-\d\d)/)?.[1]
    || html.match(/itemprop="datePublished" content="(\d{4}-\d\d-\d\d)/)?.[1];
  if (iso) return iso;
  const m = html.match(/"(?:dateText|publishDate)":\{"simpleText":"[^"]*?([A-Z][a-z]{2}) (\d{1,2}), (\d{4})"/);
  const miesiac = m && MIESIACE.indexOf(m[1]) + 1;
  if (miesiac) return `${m[3]}-${String(miesiac).padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

async function filmZeStrony(id) {
  const film = `${YT}/watch?v=${id}`;
  const [info, html] = await Promise.all([
    pobierz(`${YT}/oembed?format=json&url=${encodeURIComponent(film)}`, "json"),
    pobierz(`${film}&hl=en`),
  ]);
  const kanal = info?.author_url ? await kanalZeStrony(info.author_url) : null;
  return niepuste({
    tytul: info?.title,
    kanal: info?.author_name,
    avatar: kanal?.avatar,
    data: dataZeStrony(html) || kanal?.daty[id],
  });
}

const api = (co, parametry) =>
  pobierz(`https://www.googleapis.com/youtube/v3/${co}?${new URLSearchParams({ part: "snippet", key: KLUCZ, ...parametry })}`, "json");

async function filmyZApi(ids) {
  const wynik = {};
  for (let i = 0; i < ids.length; i += 50) {
    const filmy = (await api("videos", { id: ids.slice(i, i + 50).join(",") }))?.items || [];
    if (!filmy.length) continue;
    const idKanalow = [...new Set(filmy.map((f) => f.snippet.channelId))].join(",");
    const lista = (await api("channels", { id: idKanalow, maxResults: 50 }))?.items || [];
    const avatary = new Map(lista.map(({ id, snippet: s }) => [id, (s.thumbnails.medium || s.thumbnails.default)?.url]));
    for (const { id, snippet: s } of filmy) {
      wynik[id] = niepuste({
        tytul: s.title,
        kanal: s.channelTitle,
        avatar: avatary.get(s.channelId),
        data: s.publishedAt,
      });
    }
  }
  return wynik;
}

// Data eksportu zapisana w pliku mp4 (sekundy od 1904 roku), a gdy jej nie ma, data wrzucenia na GitHuba.
async function dataPliku(plik) {
  const b = await readFile(plik);
  const i = /\.mp4$/i.test(plik) ? b.lastIndexOf("mvhd") : -1;
  if (i > 0 && i + 16 <= b.length) {
    const sekundy = b[i + 4] === 1 ? Number(b.readBigUInt64BE(i + 8)) : b.readUInt32BE(i + 8);
    const data = new Date((sekundy - 2082844800) * 1000);
    if (data.getTime() > Date.UTC(2005, 0) && data.getTime() < Date.now() + 864e5) return data.toISOString();
  }
  const zmiany = REPO && (await pobierz(`https://api.github.com/repos/${REPO}/commits?per_page=1&path=${encodeURIComponent(plik)}`, "json"));
  return zmiany?.[0]?.commit.committer.date;
}

const { sekcje, bledy } = czytajPrace(await readFile("prace.txt", "utf8"));
for (const b of bledy) console.log(`::warning file=prace.txt::${b}`);
const wszystkie = Object.values(sekcje).flat();

// To, co strona już wie, zostaje, gdy YouTube akurat nie odpowie.
const stare = (ADRES && (await pobierz(`${ADRES}/dane.json`, "json"))) || {};
const ids = [...new Set(wszystkie.filter((p) => p.id).map((p) => p.id))];
const zApi = KLUCZ && ids.length ? await filmyZApi(ids) : {};
if (KLUCZ && ids.length && !Object.keys(zApi).length) {
  console.log("::warning::YT_API_KEY nie zadziałał, próbuję bez klucza.");
}

const filmy = {};
for (const id of ids) {
  filmy[id] = { ...stare.filmy?.[id], ...(zApi[id] || (await filmZeStrony(id))) };
  const reczna = wszystkie.some((p) => p.id === id && p.data);
  const brak = ["tytul", "kanal", "avatar", "data"].filter((p) => !filmy[id][p] && !(p === "data" && reczna));
  console.log(brak.length ? `::warning::${id}: brak ${brak.join(", ")}` : `${id}: ${filmy[id].tytul}`);
}

const pliki = [];
for (const sciezka of await readdir(".", { recursive: true })) {
  if (!/\.(mp4|gif)$/i.test(sciezka) || /(^|\/)(\.git|node_modules)\//.test(sciezka)) continue;
  pliki.push(niepuste({
    sciezka,
    nazwa: basename(sciezka).normalize("NFC"),
    data: (await dataPliku(sciezka)) || stare.pliki?.find((p) => p.sciezka === sciezka)?.data,
  }));
}
pliki.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
for (const p of wszystkie) {
  if (p.plik && !pliki.some((x) => x.nazwa === basename(p.plik))) {
    console.log(`::warning file=prace.txt::Nie ma w repozytorium pliku ${p.plik}`);
  }
}
console.log(`Pliki mp4 i gif: ${pliki.length}`);

await writeFile("dane.json", JSON.stringify({ filmy, pliki }, null, 2));
