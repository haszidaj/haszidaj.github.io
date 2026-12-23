import { czytajPrace } from "./parser.mjs";

const NAZWY = { filmy: "Filmy", shortsy: "Shortsy", animacje: "Animacje" };
const $ = (id) => document.getElementById(id);

function el(tag, klasa, tekst) {
  const e = document.createElement(tag);
  if (klasa) e.className = klasa;
  if (tekst) e.textContent = tekst;
  return e;
}

// "2026-12-23..." zamienia na "23-12-26"
function ladnaData(tekst) {
  const m = tekst?.match(/^\d\d(\d\d)-(\d\d)-(\d\d)/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : "";
}

function ustawDate(pole, tekst) {
  pole.textContent = ladnaData(tekst);
  if (pole.textContent) pole.dateTime = tekst.slice(0, 10);
}

function dopisek(praca) {
  return praca.dopisek ? [el("span", "dopisek", praca.dopisek)] : [];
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

function ramka(srodek) {
  const r = el("div", "ramka");
  r.append(srodek);
  return r;
}

function przyKliknieciu(a, akcja) {
  a.addEventListener("click", (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    okno.classList.toggle("bez-tytulu", Boolean(a.closest(".animacje")));
    akcja();
  });
}

function kartaYouTube(praca, info, pionowa) {
  const a = el("a", "karta");
  a.href = `https://www.youtube.com/watch?v=${praca.id}`;
  const tytul = el("h3");
  const kanal = el("span", "kanal");
  const data = el("time");
  const kolko = el("span", "avatar");
  const podpis = el("div", "podpis");
  const opis = el("div");
  opis.append(kanal, data, ...dopisek(praca));
  podpis.append(kolko, opis);
  a.append(ramka(miniatura(praca.id, pionowa)), tytul, podpis);

  const wypelnij = (i) => {
    tytul.textContent = praca.tytul || i.tytul || "Zobacz film";
    kanal.textContent = i.kanal || "YouTube";
    ustawDate(data, praca.data || i.data);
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

  przyKliknieciu(a, () => {
    const film = el("iframe");
    film.title = tytul.textContent;
    film.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    film.referrerPolicy = "strict-origin-when-cross-origin";
    film.src = `https://www.youtube-nocookie.com/embed/${praca.id}?autoplay=1&rel=0`;
    otworz(film, tytul.textContent, pionowa, a.href);
  });
  return a;
}

function kartaPliku(praca, plik, pionowa) {
  const adres = plik.sciezka.split("/").map(encodeURIComponent).join("/");
  const nazwa = praca.tytul || plik.nazwa.replace(/\.(mp4|gif)$/i, "").replace(/[-_]+/g, " ").trim();
  const gif = /\.gif$/i.test(plik.nazwa);
  const a = el("a", "karta");
  a.href = adres;

  // Gif rusza się od razu. Z mp4 widać klatkę, a po najechaniu myszką film rusza bez dźwięku.
  const podglad = el(gif ? "img" : "video", "miniatura");
  if (gif) {
    podglad.alt = "";
    podglad.loading = "lazy";
    podglad.src = adres;
  } else {
    podglad.src = `${adres}#t=1`;
    podglad.muted = podglad.loop = podglad.playsInline = true;
    podglad.preload = "metadata";
    podglad.tabIndex = -1;
  }
  if (!gif && matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
    a.addEventListener("mouseenter", () => podglad.play().catch(() => {}));
    a.addEventListener("mouseleave", () => podglad.pause());
  }

  const data = el("time");
  ustawDate(data, praca.data || plik.data);
  const podpis = el("div", "podpis");
  const opis = el("div");
  opis.append(data, ...dopisek(praca));
  podpis.append(opis);
  a.append(ramka(podglad), el("h3", "", nazwa), podpis);

  przyKliknieciu(a, () => {
    const film = el(gif ? "img" : "video");
    film.src = adres;
    if (gif) {
      film.alt = nazwa;
    } else {
      podglad.pause();
      film.controls = film.autoplay = film.playsInline = true;
    }
    otworz(film, nazwa, pionowa);
  });
  return a;
}

const okno = $("odtwarzacz");
function otworz(film, tytul, pionowa, link) {
  $("ekran").replaceChildren(film);
  $("odtwarzacz-tytul").textContent = tytul;
  $("na-yt").hidden = !link;
  if (link) $("na-yt").href = link;
  okno.classList.toggle("pion", pionowa);
  okno.showModal();
}
okno.addEventListener("close", () => $("ekran").replaceChildren());
okno.addEventListener("click", (e) => e.target === okno && okno.close());
$("zamknij").addEventListener("click", () => okno.close());

function kontakt(etykieta, tresc, href) {
  const wiersz = el("div", "wiersz");
  const wartosc = el(href ? "a" : "strong", "wartosc", tresc);
  if (href) wartosc.href = href;
  const kopiuj = el("button", "", "Kopiuj");
  kopiuj.type = "button";
  kopiuj.setAttribute("aria-label", `Kopiuj: ${tresc} (${etykieta})`);
  kopiuj.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(tresc);
      kopiuj.textContent = "Skopiowano";
      setTimeout(() => (kopiuj.textContent = "Kopiuj"), 2000);
    } catch {
      getSelection().selectAllChildren(wartosc);
    }
  });
  wiersz.append(el("span", "etykieta", etykieta), wartosc, kopiuj);
  return wiersz;
}

function doMenu(id, nazwa) {
  const link = el("a", "", nazwa);
  link.href = `#${id}`;
  $("menu").append(link);
}

function komunikat(tekst) {
  $("prace").append(el("p", "komunikat", tekst));
}

// Fioletowa głowica na osi czasu pokazuje, jak daleko jesteś na stronie.
function przesunGlowice() {
  const zakres = document.documentElement.scrollHeight - innerHeight;
  const ile = zakres > 0 ? Math.min(1, Math.max(0, scrollY / zakres)) : 0;
  $("glowica").style.transform = `translateX(${ile * (document.documentElement.clientWidth - 2)}px)`;
}
addEventListener("scroll", przesunGlowice, { passive: true });
new ResizeObserver(przesunGlowice).observe(document.body);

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

  const pliki = dane.pliki || [];
  const znajdz = (nazwa) => pliki.find((p) => p.nazwa === nazwa.split("/").pop());
  // Pliki mp4 i gif, których nie ma w prace.txt, same trafiają do animacji.
  const wpisane = new Set(Object.values(sekcje).flat().filter((p) => p.plik).map((p) => znajdz(p.plik)));
  sekcje.animacje.push(...pliki.filter((p) => !wpisane.has(p)).map((p) => ({ plik: p.nazwa })));

  for (const [klucz, prace] of Object.entries(sekcje)) {
    const pion = klucz === "shortsy";
    const karty = prace
      .map((p) => {
        if (p.id) return kartaYouTube(p, dane.filmy?.[p.id], pion);
        const plik = znajdz(p.plik);
        return plik && kartaPliku(p, plik, pion);
      })
      .filter(Boolean);
    if (!karty.length) continue;
    doMenu(klucz, NAZWY[klucz]);
    const sekcja = el("section");
    sekcja.id = klucz;
    const siatka = el("div", `siatka ${klucz}`);
    siatka.append(...karty);
    sekcja.append(el("h2", "", NAZWY[klucz]), siatka);
    $("prace").append(sekcja);
  }
  if (!$("prace").children.length) komunikat("Nie ma tu jeszcze prac. Wklej pierwszy link w pliku prace.txt.");

  if (u.mail || u.discord) {
    const lista = el("div");
    if (u.mail) lista.append(kontakt("Mail", u.mail, `mailto:${u.mail}`));
    if (u.discord) lista.append(kontakt("Discord", u.discord));
    $("kontakt").append(el("h2", "", "Kontakt"), lista);
    $("kontakt").hidden = false;
    doMenu("kontakt", "Kontakt");
  }

  // Sekcje powstają po wczytaniu strony, więc link typu /#shortsy trzeba dowieźć ręcznie.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

start().catch((blad) => {
  console.error(blad);
  komunikat("Nie udało się wczytać prac. Odśwież stronę przez Ctrl+F5, a na telefonie spróbuj za 10 minut.");
});
