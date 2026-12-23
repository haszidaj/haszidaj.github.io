// Czyta prace.txt. Używa go i strona, i skrypt pobierający dane.
export const SEKCJE = ["filmy", "shortsy", "animacje"];

export function idFilmu(link) {
  const m = link.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#\s]*&)?v=))([\w-]{11})(?![\w-])/
  );
  return m ? m[1] : null;
}

// "23-12-26" albo "23.12.2026" zamienia na "2026-12-23"
function dataZTekstu(tekst) {
  const m = tekst.match(/^(\d{1,2})[-./](\d{1,2})[-./](?:20)?(\d{2})$/);
  if (!m || +m[1] < 1 || +m[1] > 31 || +m[2] < 1 || +m[2] > 12) return null;
  return `20${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

export function czytajPrace(tekst) {
  const ustawienia = {};
  const sekcje = Object.fromEntries(SEKCJE.map((s) => [s, []]));
  const bledy = [];
  let sekcja = null;

  tekst.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((surowa, i) => {
    const linia = surowa.trim();
    if (!linia || linia.startsWith("#")) return;

    const naglowek = linia.match(/^\[(.+)\]$/);
    if (naglowek) {
      const nazwa = naglowek[1].trim().toLowerCase();
      sekcja = SEKCJE.includes(nazwa) ? nazwa : null;
      if (!sekcja) bledy.push(`Linia ${i + 1}: nie ma sekcji [${nazwa}]`);
      return;
    }

    const pole = linia.match(/^(nick|opis|kanal|mail|discord)\s*:\s*(.*)$/i);
    if (pole) {
      ustawienia[pole[1].toLowerCase()] = pole[2].trim();
      return;
    }

    const [co, ...dodatki] = linia.split("|").map((s) => s.trim());
    const praca = {};
    const id = idFilmu(co);
    if (id) praca.id = id;
    else if (/\.(mp4|gif)$/i.test(co)) praca.plik = co.normalize("NFC");
    else return bledy.push(`Linia ${i + 1}: to nie jest link do YouTube ani plik .mp4 lub .gif: ${linia}`);
    if (!sekcja) return bledy.push(`Linia ${i + 1}: praca musi być pod [filmy], [shortsy] albo [animacje]`);

    for (const d of dodatki.filter(Boolean)) {
      const data = dataZTekstu(d);
      // Dopisek przy dacie: "*bez wstępu" albo "dopisek: bez wstępu"
      const dopisek = d.match(/^(?:dopisek\s*:\s*(.*)|(\*.+))$/i);
      if (data) praca.data = data;
      else if (dopisek) praca.dopisek = dopisek[1] ?? dopisek[2];
      else praca.tytul = praca.tytul ? `${praca.tytul} | ${d}` : d;
    }
    sekcje[sekcja].push(praca);
  });

  return { ustawienia, sekcje, bledy };
}
