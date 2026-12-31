# 02. Konfiguracja nowego komputera

## Czego potrzebujesz

- macOS, Node 24, Python 3.9+, Google Chrome.
- Dostęp do kont kandydatki **zalogowanych przez nią samą** w Chrome: Google (arkusz, Gmail), pracuj.pl, OLX.
- Rozszerzenie przeglądarkowe, które umie klikać, czytać stronę, uruchamiać JavaScript i **wgrywać pliki** (Claude in Chrome). Wbudowana przeglądarka Claude nie wgrywa plików, więc nie nadaje się do wysyłki.
- Konektory: Google Drive (eksport arkusza) i Gmail (potwierdzenia, zaproszenia).

## Instalacja (wykonuje agent)

```bash
git clone https://github.com/m-kuczkowski/pracka.git && cd pracka && npm ci
```

1. Rozpakuj prywatny ZIP w katalogu repo: `unzip pracka-prywatne-RRRR-MM-DD.zip`. Powstanie `.data/`. ZIP przekazuje użytkownik bezpieczną drogą, nigdy przez GitHub.
2. Użytkownik sam wpisuje klucze Supabase do `.env`. Nie proś o nie na czacie i nie wyświetlaj pliku.
3. `npm run review -- init --agent claude` (albo `codex`). Oczekiwany koniec: `Gotowe.`
4. Panel działa pod `http://127.0.0.1:4319`. Gdy `install` zgłosi `Bootstrap failed: 5`, użyj:

```bash
launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.jobpilot.review.plist
```

5. Sprawdzenie bez skutków ubocznych: `npm run review -- status`, `npm run review -- answer list`, `python3 scripts/agent/sheet.py`.

Identyfikator agenta ma znaczenie: ofertę zarezerwowaną jako `claude` może wysłać tylko `claude`. **Jeśli Codex ma przejąć rozpoczęte oferty, użyj na nowym komputerze tego samego identyfikatora (`--agent claude`)** i nie uruchamiaj obu komputerów jednocześnie.

## Co jest w `.data/`

| Ścieżka | Zawartość |
|---|---|
| `PRZEKAZANIE-PRYWATNE.md` | identyfikatory arkusza, konto, otwarte sprawy, stan na dzień przekazania |
| `candidate-sources.json` | miasto, konto Google, ID plików na Drive, wartości domyślne |
| `candidate/` | oryginalne CV (jedyne źródło faktów), zdjęcie, lista stanowisk z priorytetami A/B/C |
| `form-data.json` | imię, nazwisko, e-mail, telefon i litery prac do skryptów ([wzór](szablony/form-data.example.json)) |
| `form-guide.md` | instrukcja dla małego modelu, dane i tabela „CV do ofert” ([wzór](szablony/form-guide.example.md)) |
| `sent-applications.md` | rejestr wysyłek z sumą kontrolną CV |
| `accounts.md` | gdzie i jak się logować (bez haseł) |
| `tools/cvgen*.py` | generatory CV z faktami: polski, angielski, szwajcarski (DE/EN + list) |
| `cv/` | gotowe PDF; `cv/build/<partia>/` pliki źródłowe partii |
| `work/` | pliki robocze: eksporty, bloki do wklejenia, `meta_all.json`, `sentlog.txt` |

Panel, decyzje, bank odpowiedzi, pytania i notatki o portalach są w Supabase, więc nowy komputer widzi je od razu.

`python3 scripts/agent/pack_private.py` tworzy ZIP. Z opcją `--with-cvs` dołącza też wszystkie PDF; są potrzebne do wysłania ofert już zaakceptowanych, a jeszcze niewysłanych. ZIP nie zawiera `.env`.

## Odpowiedniki narzędzi

| Czynność | Claude Code | Codex lub inny agent |
|---|---|---|
| przeglądarka | `mcp__claude-in-chrome__*` | dowolne sterowanie prawdziwym Chrome z wgrywaniem plików |
| kilka akcji naraz | `browser_batch` | wywołania po kolei |
| eksport arkusza | Drive `download_file_content` | konektor Drive albo Plik → Pobierz → .xlsx |
| poczta | Gmail `search_threads`, `get_thread` | konektor Gmail albo karta Gmaila |
| mały model | subagent `model: haiku` | najszybszy dostępny model |
| średni model | subagent `model: sonnet` | model średni; gdy brak subagentów, osobny przebieg kontroli od zera |
| pytanie z opcjami | `AskUserQuestion` | krótka lista opcji na czacie |

Jeśli któregoś narzędzia brakuje, powiedz o tym i wykonaj kroki, które się da. Nie omijaj braku, np. nie wysyłaj formularza bez CV, bo nie działa wgrywanie.

Codex potrzebuje dostępu do sieci w sandboxie; konfiguracja jest w [docs/agents.md](../agents.md).

## Początek każdej sesji

1. Przeczytaj `.data/PRZEKAZANIE-PRYWATNE.md` i `candidate-sources.json`.
2. `npm run review -- status` (co jest w toku) i `npm run review -- pending` (decyzje do przeniesienia).
3. Wyeksportuj arkusz i odczytaj obie zakładki (rozdział 03).
4. Sprawdź listę otwartych kart. **Nie zamykaj kart, których nie otworzyłeś**: mogą mieć wypełnione formularze czekające na kandydatkę.
