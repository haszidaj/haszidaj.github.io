// Czyta prace.txt. Używa go i strona, i skrypt pobierający dane.
export const SEKCJE = ["filmy", "shortsy", "animacje"];

export function idFilmu(link) {
  const m = link.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:shorts\/|embed\/|live\/|watch\?(?:[^#\s]*&)?v=))([\w-]{11})(?![\w-])/
  );
  return m ? m[1] : null;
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

    const pole = linia.match(/^(nick|opis|kanal|discord)\s*:\s*(.*)$/i);
    if (pole) {
      ustawienia[pole[1].toLowerCase()] = pole[2].trim();
      return;
    }

    const [link, ...reszta] = linia.split("|");
    const id = idFilmu(link);
    if (!id) bledy.push(`Linia ${i + 1}: to nie jest link do filmu na YouTube: ${linia}`);
    else if (!sekcja) bledy.push(`Linia ${i + 1}: link musi być pod [filmy], [shortsy] albo [animacje]`);
    else sekcje[sekcja].push({ id, tytul: reszta.join("|").trim() });
  });

  return { ustawienia, sekcje, bledy };
}
