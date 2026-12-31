# 03. Arkusz Google

Arkusz to główny widok kandydatki. Każda zmiana etapu musi się w nim znaleźć tego samego dnia.

## Zakładki

- **Znalezione oferty**: wszystkie oferty z Polski, jeden wiersz na ofertę.
- **Aplikacje**: jeden wiersz na wysłaną aplikację.
- **Szwajcaria** (jeśli jest): osobne zasady, rozdział 09.
- Pozostałe zakładki: nie edytuj bez polecenia.

## Kolumny „Znalezione oferty”

(Starszy arkusz) Nagłówek kolumny E bywa zastąpiony nazwą miasta z filtra; zawsze jest to miasto.

| Kol. | Znaczenie                           | Kol.  | Znaczenie                      |
| ---- | ----------------------------------- | ----- | ------------------------------ |
| A    | ID `OF-RRRRMMDD-NNN`                | K     | uzasadnienie oceny             |
| B    | data znalezienia                    | **L** | **status**                     |
| C    | stanowisko                          | **M** | **data ostatniej weryfikacji** |
| D    | firma                               | N     | kategoria                      |
| E    | miasto (`Zdalnie (Polska)`, `Łódź`) | O     | aktualność                     |
| F    | lokalizacja, tryb                   | P     | termin oferty                  |
| G    | link                                | Q     | inne źródła                    |
| H    | wynagrodzenie                       | **R** | **wymagania i uwagi**          |
| I    | rodzaj umowy                        | S     | rezerwacja (stare; nie używaj) |
| J    | ocena 0–100 (może być pusta)        |       |                                |

## Statusy (kolumna L)

```text
Nowa / Do rozważenia → Oczekuje na zatwierdzenie → Zatwierdzona → Zaaplikowano
                     ↘ Pominięta (na pewno nie)      ↘ Do poprawy → Oczekuje na zatwierdzenie
                     ↘ Nieaktualna                   ↘ Oferta odrzucona
```

| Status                    | Kiedy                      | Co wpisać poza L                                               |
| ------------------------- | -------------------------- | -------------------------------------------------------------- |
| Oczekuje na zatwierdzenie | CV jest w panelu           | M = dziś, R zaczyna się od `CV: <plik>. `                      |
| Zatwierdzona              | kandydatka zaakceptowała   | M = dziś, potem `ack`                                          |
| Zaaplikowano              | portal potwierdził wysyłkę | M = data wysyłki, R zaczyna się od `CV: <plik>. `              |
| Pominięta                 | na pewno nie wysyłamy      | R zaczyna się od `Nie: <powód>. `                              |
| Nieaktualna               | oferta wygasła             | O = `Nieaktualna`, R: `Zweryfikowano RRRR-MM-DD: <podstawa>. ` |
| Oferta odrzucona          | „Nie wysyłaj” w panelu     | powód w R, potem `ack` i `release`                             |

„Zaznacz jako Nie” oznacza: L = `Pominięta` i R zaczyna się od `Nie: `.

„Do rozważenia” z „Nie: …” w kolumnie R to stara ocena. Sprawdź ją regułą z rozdziału 04.

### Dopiski na początku kolumny R

Dopisz przed istniejącym tekstem; starego tekstu nie kasuj.

- `CV: CV Imię Nazwisko - FIRMA.pdf. `: zawsze, gdy CV istnieje
- `WYMAGA KONTA (portal). `
- `CZEKA NA <IMIĘ KANDYDATKI>: <co ma kliknąć lub nagrać>. `
- `CZEKA NA ODPOWIEDZI w panelu. `
- `CZEKA NA ZGODĘ: <jaka zgoda>. `
- `WSTRZYMANA (portfolio). `; status L zostaje bez zmian („Zatwierdzona”, gdy CV jest zaakceptowane, inaczej „Do rozważenia”)
- `Brak potwierdzenia aktualności RRRR-MM-DD: <powód>. `

Po wysyłce usuń dopiski „CZEKA…”; `applied_rows.py` robi to sam.

## Kolumny „Aplikacje”

A ID `APL-RRRRMMDD-NNN` (numeracja od 001 każdego dnia) · B stanowisko · C firma · D miasto · E lokalizacja · F data aplikacji · G plik CV + `(v1, zatwierdzone)` · H puste · I link · J źródło, np. `pracuj.pl` · K umowa · L wynagrodzenie · M dopasowanie (zostaw puste) · N `Wysłano` · O data ostatniego kontaktu = F · P follow-up = F + 7 dni · Q odpowiedzi z formularza · R kategoria · S ID oferty · T, U, V daty odpowiedzi, zaproszenia, oferty pracy · W dowód, np. `potwierdzenie portalu i e-mail`.

Statusy N i co z nimi robić po odpowiedzi firmy: rozdział [15](15-po-wyslaniu.md).

## Odczyt

Nie czytaj arkusza zrzutami ekranu. Eksportuj:

1. Drive `download_file_content` z `fileId` arkusza i `exportMimeType` = `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
2. Odczytaj zakładki:

```bash
python3 scripts/agent/sheet.py read latest "Znalezione oferty" .data/work/zn-przed.json
python3 scripts/agent/sheet.py read latest "Aplikacje" .data/work/ap-przed.json
```

`latest` bierze najnowszy eksport zapisany przez Claude Code, także z innej sesji. Skrypt wypisuje plik i godzinę: sprawdź, że to eksport sprzed chwili. Gdy pracuje kilka sesji albo inny agent, zawsze podaj ścieżkę pliku zamiast `latest`. JSON ma postać `{"numer wiersza": {"A": "OF-…", "C": "…"}}`. Daty są liczbami seryjnymi (46384.0 = 2026-12-28); skrypty przeliczają je same.

## Edycja krok po kroku

Edytuj w karcie Chrome z arkuszem, wklejając gotowe bloki. Nigdy nie przepisuj dużych fragmentów ręcznie.

**1. Zrób świeży eksport** (`zn-przed.json`). Kandydatka mogła posortować lub zmienić wiersze.

**2. Zapisz zmiany** w `.data/work/zmiany.json`:

```json
{
  "OF-20260105-004": { "L": "Zatwierdzona", "M": "2026-01-06" },
  "OF-20260105-007": {
    "L": "Pominięta",
    "M": "2026-01-06",
    "R": "Nie: sprzedaż i pozyskiwanie klientów. …dotychczasowy tekst…"
  }
}
```

W R podaj **cały** nowy tekst komórki, razem ze starym.

**3. Przygotuj bloki:**

```bash
python3 scripts/agent/sheet.py plan .data/work/zn-przed.json .data/work/zmiany.json .data/work/wklej
```

Wynik to adres i plik, np. `L105:M105  .data/work/wklej/wklej-01-L105.tsv`.

**4. Dla każdego bloku** najpierw schowek, osobnym poleceniem i **przed** akcjami w Chrome:

```bash
LANG=en_US.UTF-8 pbcopy < .data/work/wklej/wklej-01-L105.tsv
```

Bez `LANG` polskie litery się psują. Potem jeden `browser_batch` w karcie arkusza:

```json
[
  {
    "name": "computer",
    "input": {
      "action": "left_click",
      "coordinate": [50, 126],
      "tabId": 1,
      "action_summary": "Focuses the name box"
    }
  },
  { "name": "computer", "input": { "action": "key", "text": "cmd+a", "tabId": 1 } },
  { "name": "computer", "input": { "action": "type", "text": "L105\n", "tabId": 1 } },
  { "name": "computer", "input": { "action": "wait", "duration": 3, "tabId": 1 } },
  {
    "name": "computer",
    "input": {
      "action": "key",
      "text": "cmd+v",
      "tabId": 1,
      "action_summary": "Pastes status and date into L105:M105"
    }
  },
  { "name": "computer", "input": { "action": "wait", "duration": 5, "tabId": 1 } },
  { "name": "computer", "input": { "action": "screenshot", "tabId": 1, "scale": 0.5 } }
]
```

- `(50,126)` to pole nazwy komórki po lewej nad arkuszem. Przyciski zakładek są na dole (y ≈ 676). Położenie zależy od okna: **najpierw zrób zrzut i popraw współrzędne**.
- Zakładkę zmieniaj kliknięciem na dole i sprawdź na zrzucie, która jest aktywna, zanim wkleisz.
- Kilka małych bloków z tym samym tekstem można wkleić w jednym `browser_batch`; inny tekst wymaga nowego `pbcopy`, czyli osobnego kroku.
- Pojedynczą krótką komórkę można wpisać: adres + Enter, tekst + Enter. Znak tabulacji w `type` trafia do komórki zamiast przejść dalej.
- Nie włączaj, nie zmieniaj i nie usuwaj filtra. Gdy filtr ukrywa docelowe wiersze, wklejaj bloki po jednym widocznym wierszu i sprawdź wynik eksportem.

**5. Skontroluj**: drugi eksport i porównanie. Bez tego edycja nie jest skończona.

```bash
python3 scripts/agent/sheet.py read latest "Znalezione oferty" .data/work/zn-po.json
python3 scripts/agent/sheet.py check .data/work/zn-przed.json .data/work/zn-po.json .data/work/zmiany.json
```

Oczekiwane: `OK: N komórek zgodnych, nic innego się nie zmieniło`. Gdy pojawi się „niespodziewana zmiana”, ustal, czy to edycja kandydatki. Swoją pomyłkę cofnij (`cmd+z` albo wartość z `zn-przed.json`) i sprawdź ponownie. Google zapisuje zmiany z kilkusekundowym opóźnieniem.

**6. Dopiero teraz `ack`**, jeśli zmiana dotyczyła decyzji z panelu.

## Nowe wiersze

`new_rows.py` nadaje ID na podstawie świeżego eksportu, pomija powtórzone linki i ostrzega o podobnych ofertach. Wklej `nowe.tsv` od podanej komórki, np. `A1015`, zrób nowy eksport i sprawdź: `python3 scripts/agent/sheet.py check-new .data/work/zn-przed.json .data/work/zn-z-nowymi.json .data/work/nowe/nowe-z-id.json`. Kolumny J i K zostaw puste. Kategorie N: kilka stałych nazw pasujących do listy stanowisk, np. Administracja, Obsługa klienta, Logistyka, HR / kadry. Gdy brakuje pustych wierszy na dole, dodaj je przyciskiem „Dodaj” pod arkuszem.

## Oferty wymagające konta

Dopisz `WYMAGA KONTA (portal). ` w R. Lista dla kandydatki jest w osobnym arkuszu „Oferty wymagające założenia konta” (ID w `candidate-sources.json`). Gdy `accountsNeededFile` jest puste, wystarcza dopisek w R; osobną listę załóż tylko na prośbę. Otwieraj go na koncie kandydatki (`/u/1/` w adresie, gdy domyślne konto Chrome jest inne) i nie czytaj kolumny I.
