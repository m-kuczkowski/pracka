# 07. Wysyłka

## Role

| Kto                       | Co robi                                                                                                       | Czego nie robi                                    |
| ------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| **mały model** (Haiku)    | otwiera formularz, wpisuje dane, wgrywa CV                                                                    | nie klika „Wyślij”, nie usuwa plików, nie zgaduje |
| **średni model** (Sonnet) | niezależnie odczytuje formularz, odpowiada `OK` albo `STOP: powód`                                            | nic nie klika i nie wpisuje                       |
| **główny agent**          | przygotowuje zadania, patrzy na formularz, robi `start`, **klika „Wyślij”**, sprawdza potwierdzenie, zapisuje | nie wysyła po `STOP` ani bez `sending`            |

Cel: średnio do 40 s na aplikację w partii. Na pracuj.pl oba modele pracują równocześnie. Pojedynczy formularz firmy trwa zwykle 75–90 s, dlatego prowadź kilka naraz. Oszczędzasz, prowadząc kilka ofert równolegle i łącząc akcje, nie pomijając kontroli. Trudne formularze (shadow DOM, nietypowe listy) wypełnia główny agent sam; średni model i tak sprawdza.

Gdy subagenty nie są dostępne albo zabronione, główny agent wypełnia, a potem robi drugi, osobny odczyt całego formularza przed wysłaniem.

## Przed partią

1. Decyzje odebrane, arkusz zmieniony, `ack` wykonane (rozdział 06).
2. **Sprawdź pocztę** (rozdział [15](15-po-wyslaniu.md)). Gdy jest wiadomość o zatrudnieniu, umowie lub badaniach, wstrzymaj całą partię i zapytaj kandydatkę, czy wysyłać dalej. W teście agent zauważył taki e-mail dopiero po wysłaniu CV do innej firmy.
3. Wstrzymaj oferty z portfolio. Sprawdź terminy; najpilniejsze idą pierwsze.
4. `npm run -s review -- portal get <adres>` dla każdego portalu w partii.
5. Sprawdź w `sent-applications.md`, czy ta firma nie dostała już CV na to samo stanowisko.
6. Zbierz zgody potrzebne na całą partię i zapytaj raz: usuwanie wysłanych CV z pracuj.pl, regulaminy (z nazwami portali i firm), treść e-maili.
7. Podziel oferty: pracuj.pl · OLX · formularze firm bez konta · e-mail · wymagające konta (tylko oznacz).

## Jedna oferta na pracuj.pl

**1. Karta.** `navigate` z `newTab: true` na `https://www.pracuj.pl/aplikowanie/formularz/<10-cyfrowy numer>`. Zapisz `tabId`.

**2. Zadania:**

```bash
python3 scripts/agent/form_tasks.py pracuj OF-20260105-004 123456 "Przykład Sp. z o.o." "Koordynatorka biura" .data/work/zadania
```

**3. Oba subagenty naraz**, w jednej wiadomości (kontroler sam czeka, aż CV się wgra):

```text
Agent(model: haiku, subagent_type: general-purpose, description: "Fill Przykład form"):
Przeczytaj <repo>/.data/work/zadania/OF-20260105-004-haiku.txt i wykonaj dokładnie. Narzędzia załaduj jednym ToolSearch: select:mcp__claude-in-chrome__browser_batch. Nigdy nie klikaj „Wyślij”.

Agent(model: sonnet, subagent_type: general-purpose, description: "Check Przykład form"):
Przeczytaj <repo>/.data/work/zadania/OF-20260105-004-sonnet.txt i wykonaj. Narzędzia załaduj jednym ToolSearch: select:mcp__claude-in-chrome__browser_batch. Tylko odczyt.
```

**4. Wyniki.** Oczekiwane: `GOTOWE CV Imię Nazwisko - PRZYKLAD BIURO.pdf` i `OK`.

- `LIMIT CV` → okno z listą plików zostaje otwarte. Jeśli masz zgodę na tę partię: usuń **jeden** plik, który jest w rejestrze jako wysłany. „Usuń” działa od razu, a nowe CV wgrywa się samo. Potem sprawdź nazwę pliku i powtórz kontrolę.
- Raportowi małego modelu nie ufaj na słowo: w teście podał, że zgoda jest odznaczona, choć była zaznaczona. Liczy się odczyt pól i kontrola średniego modelu.
- `STOP` → popraw i uruchom kontrolę jeszcze raz. Nie uznawaj `STOP` za pomyłkę bez obejrzenia formularza.

**5. Własna kontrola**: zrzut formularza. Firma i stanowisko, dokładna nazwa pliku, dane, „Pomiń wiadomość” zaznaczone, opcjonalne zgody odznaczone.

**6. Zgoda systemu i kliknięcie:**

```bash
python3 scripts/agent/review_many.py start 20260105-004
```

Tylko `OK sending` pozwala kliknąć „Wyślij”. `not-approved` → brak akceptacji; `sheet-not-updated` → zrób arkusz i `ack`; `state:reserved` → CV nie trafiło do panelu; `state:sending`, `unclear` lub `sent` → ktoś już zaczął wysyłkę, sprawdź pocztę i historię; `not-owner` → brak rezerwacji albo inny agent. Po `start` nie działa `release`, dlatego `start` jest zawsze ostatni przed kliknięciem.

**7. Pytania od pracodawcy.** Po wysłaniu może pojawić się krok 2. Dokończ go **od razu**, bo sesja wygasa i zgłoszenie nie dochodzi. Odpowiadaj z banku; brak faktu → zapytaj kandydatkę na czacie natychmiast.

**8. Potwierdzenie:** strona `dziekujemy.pracuj.pl` lub „Dziękujemy” i brak dalszych obowiązkowych kroków.

```bash
python3 scripts/agent/review_many.py sent 20260105-004
```

## Formularz firmy

1. Otwórz formularz w nowej karcie. Zamknij baner cookies wyborem „tylko niezbędne”.
2. `form_tasks.py other OF-… <tabId> "<firma>" "<stanowisko>" .data/work/zadania "<uwagi>"`. W uwagach podaj odpowiedzi do tej oferty i pułapki z notatek o portalu.
3. Najpierw mały model, po jego raporcie średni. Do ToolSearch małego modelu dodaj: `browser_batch, javascript_tool, find, file_upload, computer, form_input`.
4. Kilka ofert tego samego typu daj jednemu małemu modelowi jako listę (ID + adres), z poleceniem: każda w nowej karcie, nie ruszaj innych kart, na końcu ID, tabId, WYNIK, CV, POLA, BRAK z pełną treścią pytań.
5. Uzupełnij BRAK z banku, zadaj `ask`, gdy trzeba.
6. Kontrola średniego modelu → własna kontrola → `start` → „Submit” → potwierdzenie → `sent`.

### Pola, które sprawiają kłopot

- **React**: samo ustawienie wartości nie wystarcza; `form-fill.js` używa natywnego settera i zdarzeń. Po wypełnieniu zawsze odczytaj pola ponownie.
- **Lista jako pole tekstowe**: kliknij, wpisz fragment, wybierz pozycję kliknięciem lub Enterem, potwierdź na zrzucie. Sam wpisany tekst często nie jest wyborem.
- **Telefon z krajem**: najpierw kraj Poland, potem numer bez +48.
- **Autouzupełnianie z CV**: wgraj CV **najpierw**, potem popraw wszystko, co portal wpisał sam (myli firmy ze stanowiskami).
- **Pole pliku w shadow DOM**: `shadow-upload-1.js` → `find` „tmpcv file input” → `file_upload` → `shadow-upload-2.js` z numerem pola CV.
- **Dwa pola plików**: CV do „Resume/CV”, nie do „Autofill” ani „Dodatkowe pliki”.
- **Ukryta zaznaczona zgoda**: wypisz stan wszystkich checkboxów skryptem, nie ufaj zrzutowi.
- **Pensja**: część pól przyjmuje tylko liczbę. Użyj „jednej liczby” z tabeli Dane. Gdy maksimum w ogłoszeniu jest niższe niż oczekiwania z tabeli, zapytaj.
- **Przedziały pensji**: gdy oczekiwania obejmują dwa przedziały z listy (np. 6–8 tys., a lista ma 6–7 i 7–8), wybierz ten, w którym zaczynają się oczekiwania, i pokaż wybór w pakiecie. Taka odpowiedź trafia po akceptacji do banku, ale dotyczy tylko tego formularza: nie używaj jej jako ogólnych oczekiwań.
- **Brak pola zgody**: czasem samo „Wyślij” oznacza zgodę na przetwarzanie danych w tej rekrutacji. Osobne pytanie nie jest potrzebne, bo kandydatka zaakceptowała wysyłkę. Zapytaj, gdy tekst obejmuje też przyszłe rekrutacje, przekazanie danych innym firmom albo regulamin konta.

## Wynik wysyłki

| Co widzisz                         | Zrób                                                                               |
| ---------------------------------- | ---------------------------------------------------------------------------------- |
| strona potwierdzenia               | `sent`                                                                             |
| brak reakcji, błąd, wygasła sesja  | `unclear`, potem poczta i historia portalu. Nie klikaj „Wyślij” drugi raz w ciemno |
| e-mail potwierdzający po `unclear` | `sent`                                                                             |
| na pewno nie doszło                | po sprawdzeniu ponów i dopiero wtedy `sent`                                        |
| CAPTCHA                            | procedura poniżej                                                                  |

### Gdy „Wyślij” musi kliknąć kandydatka (CAPTCHA, kod)

1. Najpierw komplet: wszystkie odpowiedzi, właściwe CV, `OK` średniego modelu, Twoja kontrola. Gdy brakuje odpowiedzi, zadaj `ask`, dopisz `CZEKA NA ODPOWIEDZI w panelu. ` i **nie** proś jeszcze o kliknięcie ani nie rób `start`.
2. `start <ID>` → `sending`.
3. W arkuszu `CZEKA NA <IMIĘ KANDYDATKI>: kliknąć „…” i Wyślij. `. Napisz jej: która karta, co kliknąć, do kiedy. Poproś o znak, gdy skończy.
4. Gdy napisze, że gotowe: sprawdź stronę potwierdzenia lub pocztę, dopiero potem `sent` i zapis jak zwykle. Brak dowodu → `unclear`.

pracuj.pl oznacza ofertę jako wysłaną już po „Kontynuuj aplikowanie”, choć formularz firmy jest pusty. To **nie** jest dowód. Dowodem jest potwierdzenie na stronie firmy lub jej e-mail.

## E-mail

Tylko za zgodą na konkretną treść. Załącznik w konektorze Gmail: `content` = `sha256:<suma pliku>:<ścieżka bezwzględna>`, `filename` = nazwa CV. Temat z numerem referencyjnym z ogłoszenia. Wzór:

```text
Dzień dobry,

przesyłam CV na stanowisko <nazwa> (nr ref. <nr>). Mogę zacząć od zaraz.

Pozdrawiam,
<Imię Nazwisko>
<telefon>
```

## Po partii

**1. Poczta:** Gmail `newer_than:1d -in:sent`, także następne strony wyników. Potwierdzenie z e-maila zapisz jako `potwierdzenie portalu i e-mail`. Przy okazji zgłoś zaproszenia na rozmowy, testy i odmowy.

**2. Wiersze i rejestr:** świeży eksport obu zakładek, potem:

```bash
python3 scripts/agent/applied_rows.py .data/work/zn-przed.json .data/work/ap-przed.json .data/work/po-wysylce --answers .data/work/odpowiedzi.json 20260105-004 20260105-007
```

`odpowiedzi.json`: `{"OF-20260105-004": {"answers": "6000–8000 zł brutto; od zaraz", "proof": "potwierdzenie portalu i e-mail", "portal": "pracuj.pl"}}`. Jeśli wysłano drugą wersję CV, popraw `v1` w TSV i rejestrze.

**3. Arkusz:** wklej `aplikacje.tsv` w zakładce Aplikacje od podanej komórki, a `zmiany.json` przez `sheet.py plan`. Sprawdź nowymi eksportami: „Znalezione oferty” przez `sheet.py check`, „Aplikacje” przez `sheet.py diff .data/work/ap-przed.json .data/work/ap-po.json` (mają się pojawić tylko nowe wiersze).

**4. Pozostałe oferty partii** dostają dopisek w R, co je blokuje. Zapisz je w `blokady.json`, np. `{"OF-20260105-009": "WYMAGA KONTA (Workday). "}`, i dodaj w kroku 2 `--blocked .data/work/blokady.json`; trafią do tego samego `zmiany.json`.

**5. Notatki o portalach:** `npm run -s review -- portal note olx.pl "Po Aplikuj aplikacja jest już wysłana; potem 3 nieobowiązkowe pytania"`. Tylko nawigacja, bez danych kandydatki.

**6. Karty:** zamknij te, które sam otworzyłeś i skończyłeś. Zostaw czekające na kandydatkę.

**7. Podsumowanie** według wzoru:

```text
Wysłałam 31 z 53 CV. Wszystkie mają potwierdzenie, a 24 także e-mail.

Potrzebne Twoje kliknięcie (formularze są gotowe w Chrome):
- Firma A: zaznacz „Jestem człowiekiem” i kliknij Wyślij, do 2.02
Wymagają konta: Firma B, Firma C
Czekają na odpowiedzi w panelu: Firma D
Nie wysłałam: Firma E, przycisk Apply prowadzi do błędu

Czy mam zaakceptować regulamin portalu X i wysłać aplikację do firmy F?
```
