# Portfolio haszidaj

Strona: https://haszidaj.github.io

## Dodawanie prac

- **YouTube:** otwórz `prace.txt`, kliknij ołówek, wklej link pod `[filmy]`, `[shortsy]` albo `[animacje]` i zapisz.
- **MP4 lub GIF:** kliknij **Add file → Upload files** i wrzuć plik. Sam pojawi się w sekcji Animacje, a tytułem będzie nazwa pliku. Przez przeglądarkę wejdzie plik do 25 MB.

Własny tytuł i datę dopisujesz w `prace.txt` po kresce: `plik.mp4 | Tytuł | 23-12-26`.

W tym samym pliku zmienisz opis, mail i Discorda. Kolory są na początku `style.css`.

## Gdy brakuje daty

Dopisz ją ręcznie po kresce albo dodaj darmowy klucz do YouTube:

1. Na https://console.cloud.google.com załóż projekt, włącz **YouTube Data API v3** i w **Credentials** utwórz **API key**.
2. Na GitHubie wejdź w **Settings → Secrets and variables → Actions → New repository secret**. Nazwa: `YT_API_KEY`, wartość: klucz.
3. Kliknij **Actions → Strona → Run workflow**.

Nie wklejaj klucza do żadnego pliku w repozytorium.
