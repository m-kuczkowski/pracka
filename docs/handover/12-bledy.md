# 12. Błędy, które już się zdarzyły

| Co się stało                                                                      | Skutek                                                         | Zasada                                                                           |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| ID nadane bez świeżego eksportu                                                   | 15 podwójnych wpisów w panelu, usuwanie wymagało zgody         | `new_rows.py` na świeżym eksporcie; najpierw wiersz w arkuszu, potem `cv_add.py` |
| Odrzucenie 406 ofert za drobne braki                                              | kandydatka straciła dobre oferty                               | brak to ryzyko, nie „Nie”                                                        |
| Uznanie „wysłane” na pracuj.pl za dowód                                           | CV nie dotarło do firmy                                        | liczy się potwierdzenie formularza firmy                                         |
| Zostawienie kroku 2 na później                                                    | „błąd przy próbie dostarczenia”                                | krok 2 od razu                                                                   |
| Domyślne CV w formularzu                                                          | groziło wysłanie CV innej firmy                                | usuń, wgraj, odczytaj nazwę                                                      |
| Mały model pominął klauzulę, wpisał zły format pensji, nie zauważył ukrytej zgody | złapał to średni model                                         | zawsze niezależna kontrola                                                       |
| Zgoda na przyszłe rekrutacje była zaznaczona domyślnie                            | mały model jej nie odznaczył i podał, że jest pusta            | `false` w `form-fill.js`, surowy odczyt pól w raporcie                           |
| Breezy wpisał nazwy firm jako stanowiska                                          | błędna historia pracy                                          | po autouzupełnieniu popraw każdą pozycję                                         |
| `pbcopy` bez `LANG`                                                               | zepsute polskie litery                                         | `LANG=en_US.UTF-8 pbcopy`                                                        |
| Schowek i wklejanie w tej samej chwili                                            | wklejona poprzednia treść                                      | schowek osobnym krokiem przed Chrome                                             |
| Karta zniknęła między sesjami                                                     | wypełniony formularz przepadł                                  | najpierw sprawdź pocztę, czy nie wysłano; potem otwórz i wypełnij od nowa        |
| Jeden `browser_batch` na kilku stronach                                           | odmowa narzędzia                                               | jedna karta i jedna witryna na wywołanie                                         |
| Kliknięcie według starych współrzędnych                                           | klik w inne miejsce                                            | nowy zrzut po każdej zmianie strony                                              |
| Zgoda na przyszłe rekrutacje nazwana „regulaminem”                                | kandydatka zgodziła się na coś innego                          | opisuj zgodę dokładnie tak, jak brzmi                                            |
| Pliki robocze w katalogu tymczasowym                                              | mogły zniknąć                                                  | wszystko w `.data/work/`                                                         |
| Równoległa wysyłka na OLX                                                         | jedno CV na konto się nadpisuje                                | OLX po kolei                                                                     |
| Duża partia (78 CV) wypełniona w całości przez główny model, bez subagentów       | ok. 63 s na ofertę, bez drugiej kontroli, dużo zużytego limitu | fale: Haiku wypełnia, Sonnet sprawdza, główny tylko klika (rozdział 07)          |
| Konektor lub Chrome na koncie innej osoby                                         | CV wysłane z cudzego konta                                     | przed partią sprawdź konto w Gmailu, arkuszu i na portalu                        |
| Zbyt szybkie czytanie pracuj.pl                                                   | ryzyko blokady                                                 | co najmniej 2 s przerwy                                                          |

## Gdy coś nie działa

- **`reserve` / `add` odmawia:** przeczytaj `error`. Oferta mogła zostać już wysłana lub odrzucona. Nie zmieniaj ID, żeby obejść odmowę.
- **Panel nie działa:** `npm run review` w tle lub `launchctl bootstrap` (rozdział 02).
- **Chrome nie odpowiada:** sprawdź listę kart, spróbuj jeszcze raz, potem powiedz kandydatce. Nie wysyłaj przez narzędzie bez wgrywania plików.
- **Formularz bez przycisku lub z błędem 500:** `unclear` tylko po kliknięciu „Wyślij”; wcześniej zostaw „Zatwierdzona” z dopiskiem.
- **Limit czasu lub kontekstu:** zapisz stan w `.data/PRZEKAZANIE-PRYWATNE.md` (co wysłane, co otwarte, numery kart, następny wiersz) i dopiero przerwij.
