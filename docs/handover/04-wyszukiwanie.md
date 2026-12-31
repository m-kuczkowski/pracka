# 04. Wyszukiwanie i ocena ofert

## Zakres

Wszystko o zakresie jest w `.data/preferencje.md`: miasta i ich kolejność, stanowiska A/B/C, warunki, „na pewno nie”. Miasta, kategorie i słowa dla skryptów są w `.data/szukanie.json`. Gdy zmieni się jedno, popraw drugie.

Szukaj szeroko: polskie i angielskie nazwy, formy żeńskie i męskie, stanowiska pokrewne. Oceniaj po obowiązkach, nie po tytule.

## pracuj.pl (w karcie Chrome)

Portal blokuje pobieranie spoza przeglądarki, więc czytaj go skryptem w karcie zalogowanej kandydatki.

1. Otwórz nową kartę `https://www.pracuj.pl/`.
2. `javascript_tool` z wynikiem polecenia `python3 scripts/agent/search_portals.py js`. Zwraca `started` i pracuje w tle, strona co 2,2 s, kolejno dla list z `szukanie.json`.
3. Co 20–30 s odczytuj `[ND, NL.slice(-3), Object.keys(N).length]`. `ND` równe 1 oznacza koniec. Pełny przebieg trwa kilka minut; w tym czasie pracuj w innej karcie.
4. Odfiltruj oferty już znane. Wstrzyknij listę numerów z arkusza lub porównaj lokalnie: numer to 10 cyfr po `,oferta,`.
5. Odczytuj wyniki partiami, bo długi wynik jest ucinany (w Chrome zwykle po 1000 znaków, listy po 100 pozycjach; zwracaj wtedy mniejsze kawałki, aż masz całość): `Object.entries(N).slice(0,60).map(([i,v])=>[i,v.t,v.c,v.e,v.s||'',v.q,v.src].join('|'))`.

Pola: `t` stanowisko, `c` firma, `s` pensja, `e` termin, `q` szybka aplikacja, `u` link, `ty` umowa, `l` miejsce, `src` litera listy z `szukanie.json`.

Szczegóły wybranych ofert: `pracuj-details.js`; wpisz numery w tablicy na początku. Dla każdej dostajesz `exp` (archiwalna), `one` (szybka aplikacja), `form` (formularz firmy) i `x` (treść).

```js
// obowiązki i wymagania jednej oferty
const x = DT['1000000000'].x;
const a = x.search(/Twój zakres obowiązków|Your responsibilities/);
x.slice(a, a + 950); // powtarzaj z a += 950 do końca tekstu
```

## Pozostałe portale

```bash
python3 scripts/agent/search_portals.py .data/work/zn-przed.json .data/work/nowe-linki.json
```

Można podać tylko wybrane: `rocketjobs aplikuj praca olx`. Skrypt pomija linki z arkusza i filtruje tytuły. Wynik czytasz sam: filtr przepuszcza też oferty nietrafione. Komunikat „puste strony” większy od 0 oznacza blokadę lub zmianę strony; sprawdź w przeglądarce.

Potem treść wybranych ofert:

```bash
python3 scripts/agent/fetch_offers.py .data/work/oferty.txt .data/work/ogloszenia
```

`oferty.txt`: w linii ID i adres, np. `OF-20260105-004 https://apply.workable.com/firma/j/ABC123/`.

Oferty firm zagranicznych (Ashby, Greenhouse, Workable, Lever, Breezy, SmartRecruiters) znajdujesz przez wyszukiwarkę: `site:jobs.ashbyhq.com "Poland" remote coordinator`.

Indeed i LinkedIn wymagają logowania lub CAPTCHA. Nie obchodź ich; wpisz „Brak potwierdzenia aktualności…”.

## Powtórzenia

Wyszukiwarka porównuje tylko linki. Ta sama oferta na innym portalu, w innym mieście albo wystawiona ponownie wygląda więc jak nowa. `new_rows.py` wypisuje oferty tej samej firmy z arkusza: porównaj je i sprawdź rejestr wysłanych, zanim zrobisz CV.

Sprawdź osobno to, czego filtr nie wychwytuje: inne miasto, praca hybrydowa na liście zdalnych, sprzedaż ukryta w obowiązkach, tytuł programu lub dopisek ograniczający grupę kandydatów. Gdy portal pokazuje dwa terminy, wpisz wcześniejszy.

Ta sama oferta bywa na kilku portalach i pod nowym numerem. Porównaj: numer w linku, potem firmę + stanowisko + miejsce, potem treść. Jeśli to ta sama oferta, dopisz drugi link w Q. Jeśli firma ogłosiła tę samą rolę ponownie po wysłanej aplikacji, sprawdź `sent-applications.md` i zapytaj kandydatkę.

## Czy oferta jest aktywna

- pracuj.pl: „oferta archiwalna”, „Oferta wygasła”; brak przycisku Aplikuj.
- strony firm: 404, „no longer accepting”, przekierowanie na listę ofert, brak oferty w API.
- strona się nie otwiera: to **nie** jest dowód wygaśnięcia. Zostaw status i dopisz „Brak potwierdzenia aktualności…”.

Oferta archiwalna → arkusz `Nieaktualna` + `release <ID>`.

## Ocena

Odpowiedz po kolei. Pierwsze „tak” z listy odrzuceń kończy ocenę.

**Odrzuć („Nie”, L = Pominięta):**

1. Coś z listy „na pewno nie” w `preferencje.md`.
2. Sprzedaż, zimne telefony, zdobywanie klientów, także w rekrutacji, chyba że `preferencje.md` na to pozwala. Zwykła rekrutacja kandydatów jest w porządku.
3. Wymagany język, którego nie zna, albo wyższy poziom niż w CV (np. niemiecki B2).
4. Wymagana licencja, zawód regulowany, konkretne studia lub uprawnienia, których nie ma.
5. Inne twarde wymaganie sprzeczne z faktami: np. status studenta, praca na miejscu w innym mieście.

**Nie odrzucaj, wpisz jako ryzyko:**

- brak jednego programu, branży lub „mile widzianego” wymagania,
- rok lub dwa lata doświadczenia mniej,
- pokrewne stanowisko zamiast identycznego,
- niższa pensja lub umowa na zastępstwo.

**Wstrzymaj:** portfolio, obowiązkowe wideo lub zdjęcie. L = „Do rozważenia”, R zaczyna się od `WSTRZYMANA (portfolio). `. Powiedz o tym kandydatce.

### Przykłady

Zmyślona osoba: 2 lata relokacji pracowników, niemiecki A2, bez sprzedaży, portfolio w przygotowaniu.

| Ogłoszenie                                    | Decyzja      | Dlaczego                         |
| --------------------------------------------- | ------------ | -------------------------------- |
| Asystentka biura, „mile widziany Enova”       | przygotuj CV | Enova to ryzyko, reszta pasuje   |
| Customer Success, 60% czasu cold calling      | Nie          | pozyskiwanie klientów            |
| Koordynator relokacji, 3 lata doświadczenia   | przygotuj CV | 2 lata w CV; ryzyko, nie blokada |
| Order Management z niemieckim B2              | Nie          | w CV jest A2                     |
| Specjalistka ds. kadr, „wszystkiego nauczymy” | przygotuj CV | brak kadr to ryzyko              |
| Samodzielna księgowa, certyfikat              | Nie          | twarde uprawnienie               |
| Junior graphic designer, „wyślij portfolio”   | wstrzymaj    | czekamy na portfolio             |

## Zapis w arkuszu

Zapisz oferty w `.data/work/nowe.json` i uruchom:

```bash
python3 scripts/agent/new_rows.py .data/work/zn-przed.json .data/work/nowe.json .data/work/nowe
```

Przykład jednej oferty:

```json
[
  {
    "C": "Koordynatorka biura",
    "D": "Przykład Sp. z o.o.",
    "E": "Zdalnie (Polska)",
    "F": "Praca zdalna, firma z Łodzi",
    "G": "https://www.pracuj.pl/praca/koordynatorka-biura-lodz,oferta,1000000000",
    "H": "6 000–7 000 zł brutto",
    "I": "UoP",
    "N": "Administracja",
    "P": "2026-02-01",
    "R": "Korespondencja, umowy, Excel. Ryzyko: brak znajomości programu Enova."
  }
]
```

Oferty z oceną „Nie” też wpisz, z `"L": "Pominięta"` i R od `Nie: <powód>. `; dzięki temu nikt nie oceni ich drugi raz. Ofert spoza zakresu, które odpadły po samym tytule, nie wpisuj.

Nowe oferty: krótka ocena z listy → wiersz w arkuszu → `reserve` → dokładna analiza i CV. Oferty już obecne w arkuszu: najpierw `reserve`, potem otwarcie ogłoszenia.

Jeśli w `.data/candidate/` jest starsza, osobna lista stanowisk, uzupełnia ona `preferencje.md`; przy różnicy obowiązuje `preferencje.md`.

Kolejność pracy: najpierw oferty z terminem w ciągu 3 dni, potem według `preferencje.md`.
