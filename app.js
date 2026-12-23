import { czytajPrace } from "./parser.mjs";

const NAZWY = { filmy: "Filmy", shortsy: "Shortsy", animacje: "Animacje" };
const $ = (id) => document.getElementById(id);

function el(tag, klasa, tekst) {
  const e = document.createElement(tag);
  if (klasa) e.className = klasa;
  if (tekst) e.textContent = tekst;
  return e;
}

function ustawAvatar(kolko, nazwa, url) {
  kolko.textContent = (nazwa || "?").trim().charAt(0);
  if (!url) return;
  const img = el("img");
  img.alt = "";
  img.referrerPolicy = "no-referrer";
  img.onload = () => kolko.replaceChildren(img);
  img.src = url;
}

function miniatura(id, pionowa) {
  const pliki = pionowa ? ["oar2", "maxresdefault", "hqdefault"] : ["maxresdefault", "hqdefault"];
  const img = el("img", "miniatura");
  img.alt = "";
  img.loading = "lazy";
  let nr = 0;
  const nastepna = () => {
    if (++nr < pliki.length) img.src = `https://i.ytimg.com/vi/${id}/${pliki[nr]}.jpg`;
  };
  img.onerror = nastepna;
  // Gdy miniatury brak, YouTube podsyła szary obrazek o szerokości 120 px.
  img.onload = () => img.naturalWidth <= 120 && nastepna();
  img.src = `https://i.ytimg.com/vi/${id}/${pliki[0]}.jpg`;
  return img;
}

function ladnaData(tekst) {
  const d = new Date(tekst);
  return isNaN(d) ? "" : d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
}

function karta(praca, info, pionowa) {
  const a = el("a", "karta");
  a.href = `https://www.youtube.com/watch?v=${praca.id}`;
  const tytul = el("h3");
  const kanal = el("span", "kanal");
  const data = el("time");
  const kolko = el("span", "avatar");
  const podpis = el("div", "podpis");
  const opis = el("div");
  opis.append(kanal, data);
  podpis.append(kolko, opis);
  a.append(miniatura(praca.id, pionowa), tytul, podpis);

  const wypelnij = (i) => {
    tytul.textContent = praca.tytul || i.tytul || "Zobacz film";
    kanal.textContent = i.kanal || "YouTube";
    data.textContent = i.data ? ladnaData(i.data) : "";
    if (i.data) data.dateTime = i.data;
    ustawAvatar(kolko, i.kanal, i.avatar);
  };
  wypelnij(info || {});

  // Zapas na wypadek, gdyby automat nie zdążył albo nie dał rady pobrać danych.
  if (!info?.kanal) {
    fetch(`https://noembed.com/embed?url=${encodeURIComponent(a.href)}`)
      .then((r) => r.json())
      .then((j) => j.title && wypelnij({ ...info, tytul: j.title, kanal: j.author_name }))
      .catch(() => {});
  }

  a.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    odtworz(praca.id, tytul.textContent, pionowa);
  });
  return a;
}

const okno = $("odtwarzacz");
function odtworz(id, tytul, pionowa) {
  const film = el("iframe");
  film.title = tytul;
  film.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  film.referrerPolicy = "strict-origin-when-cross-origin";
  film.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`;
  $("ekran").replaceChildren(film);
  $("odtwarzacz-tytul").textContent = tytul;
  $("na-yt").href = `https://www.youtube.com/watch?v=${id}`;
  okno.classList.toggle("pion", pionowa);
  okno.showModal();
}
okno.addEventListener("close", () => $("ekran").replaceChildren());
okno.addEventListener("click", (e) => e.target === okno && okno.close());
$("zamknij").addEventListener("click", () => okno.close());

function komunikat(tekst) {
  $("prace").append(el("p", "komunikat", tekst));
}

async function start() {
  const [tekst, dane] = await Promise.all([
    fetch("prace.txt", { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }),
    fetch("dane.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
  ]);
  const { ustawienia: u, sekcje, bledy } = czytajPrace(tekst);
  bledy.forEach((b) => console.warn(b));

  const nick = u.nick || "haszidaj";
  $("nick").textContent = nick;
  $("opis").textContent = u.opis || "";
  document.title = `${nick}, montaż filmów`;
  ustawAvatar($("avatar"), nick, dane.avatar);

  for (const [klucz, prace] of Object.entries(sekcje)) {
    if (!prace.length) continue;
    const link = el("a", "", NAZWY[klucz]);
    link.href = `#${klucz}`;
    $("menu").append(link);

    const sekcja = el("section");
    sekcja.id = klucz;
    const siatka = el("div", `siatka ${klucz}`);
    siatka.append(...prace.map((p) => karta(p, dane.filmy?.[p.id], klucz === "shortsy")));
    sekcja.append(el("h2", "", NAZWY[klucz]), siatka);
    $("prace").append(sekcja);
  }
  if (!$("prace").children.length) komunikat("Nie ma tu jeszcze prac. Wklej pierwszy link w pliku prace.txt.");

  if (u.discord) {
    const nazwa = el("strong", "discord", u.discord);
    const kopiuj = el("button", "", "Kopiuj nazwę");
    kopiuj.type = "button";
    kopiuj.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(u.discord);
        kopiuj.textContent = "Skopiowano";
        setTimeout(() => (kopiuj.textContent = "Kopiuj nazwę"), 2000);
      } catch {
        getSelection().selectAllChildren(nazwa);
      }
    });
    const tresc = el("div");
    tresc.append(el("p", "", "Napisz do mnie na Discordzie"), nazwa, kopiuj);
    $("kontakt").append(el("h2", "", "Kontakt"), tresc);
    $("kontakt").hidden = false;
    const link = el("a", "", "Kontakt");
    link.href = "#kontakt";
    $("menu").append(link);
  }

  // Sekcje powstają po wczytaniu strony, więc link typu /#shortsy trzeba dowieźć ręcznie.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

start().catch(() =>
  komunikat("Nie udało się wczytać prac. Strona działa po wrzuceniu na GitHuba, a nie po otwarciu pliku z dysku.")
);
