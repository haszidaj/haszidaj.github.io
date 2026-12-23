# Portfolio haszidaj

## Pierwsze uruchomienie

1. Załóż na GitHubie **publiczne** repozytorium. Nazwa `twojlogin.github.io` da adres `https://twojlogin.github.io`, a każda inna `https://twojlogin.github.io/nazwa`.
2. Wejdź w **Settings → Pages** i w polu **Source** wybierz **GitHub Actions**.
3. W repozytorium kliknij **Add file → Upload files** i przeciągnij całą zawartość tego folderu, razem z folderem `.github`. Na Macu pokażesz go skrótem Cmd+Shift+kropka. Kliknij **Commit changes**.
4. Po chwili w zakładce **Actions** pojawi się zielony znaczek i strona działa.

Jeśli wrzucisz pliki przed krokiem 2, publikacja się nie uda. Ustaw wtedy Source i kliknij **Actions → Strona → Run workflow**.

## Dodawanie prac

Otwórz `prace.txt` na GitHubie, kliknij ołówek, wklej link pod `[filmy]`, `[shortsy]` albo `[animacje]` i zapisz. Resztę robi automat.

W tym samym pliku ustawisz opis, link do swojego kanału i kontakt.

## Gdy brakuje daty albo avatara

YouTube czasem blokuje serwery GitHuba. Darmowy klucz do oficjalnego API załatwia sprawę:

1. Na https://console.cloud.google.com załóż projekt, włącz **YouTube Data API v3** i w **Credentials** utwórz **API key**.
2. Na GitHubie wejdź w **Settings → Secrets and variables → Actions → New repository secret**. Nazwa: `YT_API_KEY`, wartość: klucz.
3. Kliknij **Actions → Strona → Run workflow**.

Nie wklejaj klucza do żadnego pliku w repozytorium.

## Kolory

Są na początku `style.css`, w sekcji `:root`.
