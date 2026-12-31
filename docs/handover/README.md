# Przekazanie: jak pracuje agent rekrutacyjny

Ten katalog opisuje cały proces tak, żeby nowy agent (Claude Code albo Codex) pracował **1:1** jak poprzedni. Przeczytaj wszystko po kolei przed pierwszym działaniem. Potem wracaj do rozdziału, który dotyczy bieżącego kroku.

**Dla kogo pracujesz?** Repozytorium nie jest związane z jedną osobą. „Kandydatka” to osoba, której dane są w `.data/`. Gdy `.data/` jest puste, zacznij od rozdziału [00](00-nowa-osoba.md). Gdy masz jej prywatny ZIP, zacznij od [02](02-konfiguracja.md). Danych dwóch osób nigdy nie mieszaj.

W repozytorium nie ma i nie może być danych żadnej osoby, także gdy jest prywatne. Dane osobowe, CV, odpowiedzi i stan bieżących spraw są w prywatnym katalogu `.data/` (rozdział [02](02-konfiguracja.md)). Przykłady w tych plikach są zmyślone.

## Kolejność czytania

| Plik                                           | O czym                                                                                           |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| [00-nowa-osoba.md](00-nowa-osoba.md)           | tylko na początku: CV, rozmowa, preferencje, arkusz, pierwsze CV                                 |
| [konta-i-polaczenia.md](konta-i-polaczenia.md) | nowa osoba: Gmail, profil Chrome, pracuj.pl, OLX, konektory, arkusz                              |
| [01-zasady.md](01-zasady.md)                   | czego nie wolno, kiedy pytać, jak rozmawiać z kandydatką                                         |
| [02-konfiguracja.md](02-konfiguracja.md)       | nowy komputer, pakiet prywatny, przeglądarka, różnice Claude/Codex                               |
| [03-arkusz.md](03-arkusz.md)                   | zakładki, kolumny, statusy, bezpieczna edycja w Chrome                                           |
| [04-wyszukiwanie.md](04-wyszukiwanie.md)       | skąd brać oferty, jak je oceniać, kiedy „Nie”                                                    |
| [05-cv.md](05-cv.md)                           | jak powstaje dopasowane CV i jak je sprawdzić                                                    |
| [06-panel-i-pytania.md](06-panel-i-pytania.md) | panel akceptacji, decyzje, pytania do kandydatki                                                 |
| [07-wysylka.md](07-wysylka.md)                 | formularze: mały model wypełnia, średni sprawdza, główny agent wysyła                            |
| [08-portale.md](08-portale.md)                 | instrukcja dla każdego portalu i znane pułapki                                                   |
| [09-szwajcaria.md](09-szwajcaria.md)           | tylko gdy osoba szuka też pracy w Szwajcarii i sama aplikuje                                     |
| [10-rozmowy.md](10-rozmowy.md)                 | przygotowanie do rozmów, listy motywacyjne, odnajdywanie ofert                                   |
| [11-przyklad.md](11-przyklad.md)               | jedna oferta od znalezienia do potwierdzenia, polecenie po poleceniu                             |
| [12-bledy.md](12-bledy.md)                     | błędy, które już popełniliśmy, i co robić zamiast tego                                           |
| [15-po-wyslaniu.md](15-po-wyslaniu.md)         | odpowiedzi firm, terminy, uczenie się na decyzjach, koniec sesji                                 |
| [dla-osoby.md](dla-osoby.md)                   | krótki przewodnik dla osoby szukającej pracy                                                     |
| [13-sprawdzian.md](13-sprawdzian.md)           | pytania kontrolne dla nowego agenta; odpowiedzi w [14-klucz.md](14-klucz.md), czytaj po własnych |

Do tego: `.data/preferencje.md` (zasady tej osoby: gdzie, co, na pewno nie), `.data/PRZEKAZANIE-PRYWATNE.md` (otwarte sprawy) i `.data/form-guide.md` (dane do formularzy).

Gdy ten katalog mówi co innego niż [docs/agents.md](../agents.md), ważniejszy jest ten katalog, razem z `.data/preferencje.md` i `.data/PRZEKAZANIE-PRYWATNE.md`; w sprawach gustu i zakresu `preferencje.md` jest ważniejsze niż ten katalog. To samo dotyczy starszej listy stanowisk w `.data/candidate/`. Polecenia użytkownika w bieżącej rozmowie są ważniejsze od obu, ale nie znoszą zasad bezpieczeństwa z rozdziału 01.

## Proces w skrócie

```text
1 ZNAJDŹ      portale → nowe wiersze w arkuszu
2 OCEŃ        otwórz ogłoszenie → aktywne? pasuje? → „Nie”, „Nieaktualna” albo dalej
3 ZAREZERWUJ  reserve <ID>                     (po krótkiej ocenie, przed pisaniem CV)
4 CV          spec.txt → cv_build.py → kontrola wzrokowa
5 PANEL       cv_add.py → arkusz: „Oczekuje na zatwierdzenie”
6 DECYZJA     kandydatka klika w panelu, pisze „Gotowe, wysyłaj”
7 ARKUSZ      pending → arkusz: „Zatwierdzona” → ack
8 FORMULARZ   fala 4–9 ofert naraz: małe modele wypełniają → średnie sprawdzają
9 WYŚLIJ      start (musi być „sending”) → główny agent klika „Wyślij”
10 ZAPISZ     potwierdzenie strony + e-mail → sent → arkusz, Aplikacje, rejestr, notatka o portalu
11 ŚLEDŹ      poczta → status w Aplikacjach → rozmowa, test albo odmowa
```

## Co oznaczają polecenia kandydatki

| Pisze                                                     | Robisz                                                                         |
| --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| „Znajdź nowe oferty i stwórz CV do nich”                  | kroki 1–5, na końcu mówisz, ile CV czeka w panelu                              |
| „Przygotuj CV dla kolejnych ofert, im więcej, tym lepiej” | kroki 2–5 dla ofert „Nowa” i „Do rozważenia”                                   |
| „Gotowe, wysyłaj”                                         | kroki 6–10 dla **wszystkich** ofert zaakceptowanych w panelu                   |
| „Odpowiedziałam w panelu, dokończ X”                      | odbierz odpowiedzi (`wait`), dokończ formularz X                               |
| „Tak, wyślij X”                                           | zgoda na jedną rzecz, o którą pytałeś w poprzedniej wiadomości; nic więcej     |
| „Wysłałam wszystko, zmień statusy”                        | Szwajcaria: kolumna L = „Zaaplikowano” dla ostatniej dziesiątki                |
| „…i przygotuj kolejne 10 ofert”                           | Szwajcaria: także następne 10                                                  |
| „Co czeka na mnie?”                                       | kliknięcia, zgody, pytania w panelu, zaproszenia i terminy, od najpilniejszych |
| „Pokaż CV, które wysłałeś do X”                           | plik z rejestru (dokładna wersja), link do oferty, odpowiedzi z formularza     |
| „Napisz list motywacyjny do X”                            | przeczytaj ogłoszenie i CV, `cv_letter.py`, obejrzyj PDF, podaj plik           |
| „Przejrzyj stare oferty”                                  | `sheet.py terminy`, sprawdzenie ogłoszeń, statusy (rozdział 15)                |
| „Pomiń X”                                                 | nie wysyłaj; arkusz „Pominięta” z powodem, `release`, jeśli to możliwe         |
| „Zostaw obecną”                                           | przyjmij stan, o który pytałeś, zapisz go i zamknij sprawę                     |
| „Mam rozmowę w firmie X”                                  | znajdź ofertę i wysłane CV, podaj link, plik, termin; zaproponuj pytania       |

## Narzędzia w repozytorium

Uruchamiaj z katalogu głównego repo. Większość skryptów bez argumentów pokazuje pomoc; `review_many.py` i `pack_private.py` pokazują ją po `--help`, a `pack_private.py` bez argumentów od razu tworzy ZIP.

| Skrypt                                                       | Do czego                                                                                                                              |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/agent/new_person.py`                                | start nowej osoby (`create`), wskazówki o portalach (`portals`), zapis odpowiedzi do banku (`bank`) i kontrola kompletności (`check`) |
| `npm run review -- …`                                        | rezerwacje, panel, decyzje, bank odpowiedzi, notatki o portalach                                                                      |
| `scripts/agent/sheet.py`                                     | odczyt eksportu arkusza, różnice, bloki do wklejenia, kontrola po edycji                                                              |
| `scripts/agent/search_portals.py`                            | nowe ogłoszenia z RocketJobs, aplikuj.pl, praca.pl, OLX                                                                               |
| `search_portals.py js`, `scripts/agent/js/pracuj-details.js` | lista i szczegóły ofert pracuj.pl (w karcie Chrome)                                                                                   |
| `scripts/agent/fetch_offers.py`                              | treść ogłoszeń spoza pracuj.pl                                                                                                        |
| `scripts/agent/new_rows.py`                                  | ID i wiersze nowych ofert                                                                                                             |
| `scripts/agent/cv_build.py`                                  | partia CV: `spec.txt` → PDF                                                                                                           |
| `scripts/agent/cv_letter.py`                                 | list motywacyjny w PDF                                                                                                                |
| `scripts/agent/cv_add.py`                                    | rezerwacja i dodanie partii do panelu                                                                                                 |
| `scripts/agent/form_tasks.py`                                | gotowe zadania dla małego i średniego modelu; `fala` dla wielu ofert naraz                                                            |
| `scripts/agent/js/form-*.js`, `shadow-upload-*.js`           | odczyt, wypełnianie i wgrywanie plików                                                                                                |
| `scripts/agent/review_many.py`                               | `reserve`, `ack`, `start`, `sent` dla wielu ofert                                                                                     |
| `scripts/agent/applied_rows.py`                              | wiersze „Aplikacje”, zmiany statusów, rejestr                                                                                         |
| `scripts/agent/pack_private.py`                              | ZIP z prywatnymi danymi na inny komputer                                                                                              |

## Tylko ćwiczenie

Gdy polecenie brzmi „test” albo arkusz jest tylko do odczytu: zrób oferty i CV w osobnej kopii repozytorium, a panel, arkusz i portale zostaw bez zmian. `new_rows.py` nada numery tymczasowe, a `cv_add.py … --dry-run` sprawdzi pakiet bez dodawania. Przed prawdziwą pracą zrób świeży eksport i nadaj numery od nowa. `cv_build.py` dopisuje tymczasowe numery do `.data/work/meta_all.json`, dlatego nie ćwicz w kopii, w której pracujesz naprawdę.
