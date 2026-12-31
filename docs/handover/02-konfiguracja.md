# 02. Konfiguracja nowego komputera

## Czego potrzebujesz

- macOS, Node 24, Python 3.9+, Google Chrome.
- Dostęp do kont kandydatki **zalogowanych przez nią samą** w Chrome: Google (arkusz, Gmail), pracuj.pl, OLX.
- Rozszerzenie przeglądarkowe, które umie klikać, czytać stronę, uruchamiać JavaScript i **wgrywać pliki** (Claude in Chrome). Wbudowana przeglądarka Claude nie wgrywa plików, więc nie nadaje się do wysyłki.
- Konektory: Google Drive (eksport arkusza) i Gmail (potwierdzenia, zaproszenia), połączone z kontem Google tej osoby. Zakładanie kont i łączenie krok po kroku: [konta-i-polaczenia.md](konta-i-polaczenia.md).

## Instalacja (wykonuje agent)

`npm run review -- init --agent claude` instaluje na macOS stałą usługę panelu. `--no-service` ją pomija: dla ćwiczeń i drugiej kopii na tym samym komputerze. Projekt jest sprawdzany na Node 24; na nowszym npm może pokazać ostrzeżenie `EBADENGINE`, które nie przeszkadza.

Ten rozdział przenosi pracę **tej samej** osoby na inny komputer. Dla nowej osoby ZIP nie istnieje: idź do rozdziału [00](00-nowa-osoba.md).

```bash
git clone https://github.com/m-kuczkowski/pracka.git && cd pracka && npm ci
```

1. Rozpakuj prywatny ZIP w katalogu repo: `unzip pracka-prywatne-RRRR-MM-DD.zip`. Powstanie `.data/`. ZIP przekazuje użytkownik bezpieczną drogą, nigdy przez GitHub.
2. Żadne klucze nie są potrzebne: panel działa na plikach w `.data/review/`, bez bazy danych i bez sieci.
3. `npm run review -- init --agent claude` (albo `codex`). Oczekiwany wynik: liczba wpisów w panelu większa od zera i na końcu `Gotowe.` Pusty panel oznacza, że ZIP nie został rozpakowany; nie zaczynaj wtedy pracy.
4. Panel działa pod `http://127.0.0.1:4319`. Gdy `install` zgłosi `Bootstrap failed: 5`, użyj:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.jobpilot.review.plist
```

5. Sprawdzenie bez skutków ubocznych: `npm run review -- status`, `npm run review -- answer list`, `python3 scripts/agent/sheet.py`.

Identyfikator agenta ma znaczenie: ofertę zarezerwowaną jako `claude` może wysłać tylko `claude`. **Jeśli Codex ma przejąć rozpoczęte oferty, użyj na nowym komputerze tego samego identyfikatora (`--agent claude`)** i nie uruchamiaj obu komputerów jednocześnie.

## Próba narzędzi (przed pierwszą pracą na komputerze)

Sprawdź każde po kolei i powiedz, czego brakuje. Nie zaczynaj wysyłki, dopóki wszystko nie działa.

| Narzędzie         | Próba                                                                                      | Dobry wynik                                                        |
| ----------------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| przeglądarka      | lista kart, potem otwórz nową kartę z pracuj.pl                                            | widać zalogowane konto właściwej osoby                             |
| skrypt na stronie | `document.title` w tej karcie                                                              | tytuł strony                                                       |
| wgrywanie pliku   | `file_upload` próbnego PDF do pola pliku na dowolnej stronie testowej; niczego nie wysyłaj | nazwa pliku w polu                                                 |
| Gmail             | wyszukaj `newer_than:7d`                                                                   | wiadomości na konto do aplikacji                                   |
| Drive             | eksport arkusza do xlsx i `sheet.py read`                                                  | liczba wierszy, dobre nagłówki                                     |
| edycja arkusza    | karta arkusza otwarta na koncie z prawem edycji; schowek przez `pbcopy`                    | pole nazwy komórki reaguje na wpisany adres                        |
| PDF               | `cv_build.py` dla jednego CV                                                               | 1–2 strony, polskie litery                                         |
| panel             | otwórz adres panelu                                                                        | strona się otwiera; na macOS także powiadomienie po dodaniu CV     |
| subagenci         | jedno krótkie zadanie „tylko odczyt” dla małego modelu                                     | odpowiedź; gdy brak subagentów, dwa osobne przebiegi (rozdział 07) |

Komputer nie może zasypiać w trakcie wysyłki, a Chrome musi być otwarty. Instrukcja zakłada macOS. Na Linuxie: panel uruchamiaj przez `npm run review` w osobnym oknie, zamiast `pbcopy` użyj `xclip -selection clipboard`, a ścieżkę Chrome podaj w zmiennej `CHROME`.

## Co jest w `.data/`

| Ścieżka                   | Zawartość                                                                                                                               |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `PRZEKAZANIE-PRYWATNE.md` | identyfikatory arkusza, konto, otwarte sprawy, stan na dzień przekazania                                                                |
| `candidate-sources.json`  | miasto, konto Google, ID plików na Drive, wartości domyślne                                                                             |
| `preferencje.md`          | miasta, stanowiska A/B/C, „na pewno nie”, warunki, ustalenia z rozmów                                                                   |
| `szukanie.json`           | miasta, kategorie i słowa dla wyszukiwarki                                                                                              |
| `candidate/`              | oryginalne CV (jedyne źródło faktów), `cv.json` z tymi faktami dla generatora, zdjęcie                                                  |
| `pytania.json`            | odpowiedzi na typowe pytania z formularzy, źródło banku odpowiedzi                                                                      |
| `form-data.json`          | imię, nazwisko, e-mail, telefon do formularzy ([wzór](szablony/nowa-osoba/form-data.json))                                              |
| `form-guide.md`           | instrukcja dla małego modelu, dane i tabela „CV do ofert” ([wzór](szablony/nowa-osoba/form-guide.md))                                   |
| `sent-applications.md`    | rejestr wysyłek z sumą kontrolną CV                                                                                                     |
| `accounts.md`             | gdzie i jak się logować (bez haseł)                                                                                                     |
| `tools/cvgen*.py`         | tylko w starszych danych, zamiast `candidate/cv.json`                                                                                   |
| `cv/`                     | gotowe PDF; `cv/build/<partia>/` pliki źródłowe partii                                                                                  |
| `review/`                 | dane panelu: oferty, wersje CV, decyzje, bank odpowiedzi, pytania, notatki o portalach. **Nie edytuj ręcznie**, używaj `npm run review` |
| `work/`                   | pliki robocze: eksporty, bloki do wklejenia, `meta_all.json`, `sentlog.txt`                                                             |

Wszystko jest na jednym komputerze; nic nie synchronizuje się samo. Pracuj tylko na jednym komputerze naraz. Przed przeniesieniem zrób nowy ZIP, a po przeniesieniu nie używaj już starego. Zrób ZIP także po każdej większej partii: to jedyna kopia zapasowa panelu.

`python3 scripts/agent/pack_private.py` tworzy ZIP z całym panelem oraz z CV ofert, które nie zostały jeszcze wysłane. Z opcją `--with-cvs` dołącza też wszystkie wysłane CV (razem ok. 250 MB). ZIP nie zawiera `.env`.

## Odpowiedniki narzędzi

| Czynność          | Claude Code                          | Codex lub inny agent                                                |
| ----------------- | ------------------------------------ | ------------------------------------------------------------------- |
| przeglądarka      | `mcp__claude-in-chrome__*`           | dowolne sterowanie prawdziwym Chrome z wgrywaniem plików            |
| kilka akcji naraz | `browser_batch`                      | wywołania po kolei                                                  |
| eksport arkusza   | Drive `download_file_content`        | konektor Drive albo Plik → Pobierz → .xlsx                          |
| poczta            | Gmail `search_threads`, `get_thread` | konektor Gmail albo karta Gmaila                                    |
| mały model        | subagent `model: haiku`              | najszybszy dostępny model                                           |
| średni model      | subagent `model: sonnet`             | model średni; gdy brak subagentów, osobny przebieg kontroli od zera |
| pytanie z opcjami | `AskUserQuestion`                    | krótka lista opcji na czacie                                        |

Jeśli któregoś narzędzia brakuje, powiedz o tym i wykonaj kroki, które się da. Nie omijaj braku, np. nie wysyłaj formularza bez CV, bo nie działa wgrywanie.

Codex potrzebuje dostępu do sieci w sandboxie; konfiguracja jest w [docs/agents.md](../agents.md).

## Początek każdej sesji

1. Przeczytaj `.data/preferencje.md`, `.data/PRZEKAZANIE-PRYWATNE.md` i `candidate-sources.json`.
2. `npm run review -- status` (co jest w toku) i `npm run review -- pending` (decyzje do przeniesienia).
3. Wyeksportuj arkusz i odczytaj obie zakładki (rozdział 03).
4. Sprawdź pocztę i zapisz odpowiedzi firm (rozdział [15](15-po-wyslaniu.md)).
5. `python3 scripts/agent/sheet.py terminy .data/work/zn-przed.json`: co ma bliski termin, a co jest po terminie.
6. Sprawdź listę otwartych kart. **Nie zamykaj kart, których nie otworzyłeś**: mogą mieć wypełnione formularze czekające na kandydatkę.
7. Napisz krótko, co zastałeś: zaproszenia, pilne terminy, co czeka na kandydatkę. Potem wykonaj jej polecenie.

Koniec sesji: lista w rozdziale [15](15-po-wyslaniu.md).
