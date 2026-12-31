# 00. Nowa osoba

Zacznij tutaj, gdy w `.data/` nie ma jeszcze danych osoby, dla której masz szukać pracy. W całej dokumentacji „kandydatka” oznacza **tę** osobę; dopasuj formę do niej.

**Jedna kopia repozytorium = jedna osoba.** Nigdy nie mieszaj danych: nie używaj cudzego ZIP-a, CV, arkusza, panelu ani banku odpowiedzi. Jeśli `.data/` zawiera dane kogoś innego, zatrzymaj się i poproś o osobną kopię. Druga kopia na tym samym komputerze: `init … --no-service` i `npm run review -- serve --port 4320`, bo port 4319 i usługa należą do pierwszej.

## 0. Konta i połączenia

Nowy Gmail, profil Chrome, pracuj.pl, OLX, konektory Gmail i Drive, rozszerzenie i arkusz: prowadź osobę przez [konta-i-polaczenia.md](konta-i-polaczenia.md), po jednym kroku. Bez tego nie zaczynaj.

## 1. Pusty katalog

```bash
npm ci
python3 scripts/agent/new_person.py create
npm run review -- init --agent claude
python3 scripts/agent/new_person.py portals
```

Ostatnie polecenie wczytuje sprawdzone wskazówki o ponad 30 portalach, żeby nowa osoba nie zaczynała od zera. Daj jej też [krótki przewodnik](dla-osoby.md).

W Codexie `--agent codex`. Komunikat o pustym panelu jest tu prawidłowy.

## 2. Oryginalne CV

Poproś o aktualne CV (PDF lub DOCX), opcjonalnie zdjęcie. Zapisz je w `.data/candidate/`. Przeczytaj **całe**, także obraz strony, bo tekst z PDF gubi kolumny.

## 3. Fakty: `.data/candidate/cv.json`

- Przepisz każdą pracę i każdy punkt. Nie skracaj, nie poprawiaj liczb, nie dodawaj niczego od siebie. Im więcej prawdziwych punktów, tym lepiej da się dopasować CV.
- Każda praca dostaje jedną literę (`id`). Kolejność na liście = kolejność na CV, najnowsza pierwsza. Punkty mają numery od 0, najwyżej 16 na pracę.
- Zrób wersję polską i angielską. Tłumaczenie nie może nic dodać. Potrzebny jest inny język? Dodaj kolejną wersję (`de` ma gotowe nagłówki).
- Poziomy języków i umiejętności dokładnie jak w CV.
- Pokaż osobie niejasności: brakujące daty, luki, okresy nakładające się, różne adresy e-mail, skróty.
- **Poproś o rozwinięcie skromnych opisów**: „Co konkretnie robiłaś/eś? Ile osób, dokumentów, klientów? W jakich programach?”. Dopisz tylko to, co osoba potwierdzi, i zanotuj datę w `preferencje.md`.

## 4. Rozmowa

Zadaj pytania w 3–4 krótkich turach, nie wszystkie naraz. To, co jest w CV, tylko potwierdź.

1. **Gdzie:** miasta, dojazd, zdalnie lub hybrydowo, przeprowadzka. Co ma pierwszeństwo?
2. **Co:** jakie stanowiska tak, jakie może, jakie na pewno nie? Czy sprzedaż i telefony do klientów wchodzą w grę? Firmy, do których nie wysyłamy (np. obecny pracodawca)?
3. **Warunki:** umowa, B2B, wymiar, zmiany, weekendy, od kiedy, okres wypowiedzenia.
4. **Pensja:** widełki brutto, jedna liczba do pól liczbowych, netto, stawka godzinowa. Poniżej jakiej kwoty nie wysyłać?
5. **Fakty do formularzy:** wszystkie pozostałe pytania z `.data/pytania.json` (obywatelstwo i prawo do pracy, wykształcenie, status studenta, prawo jazdy, języki, sprzęt, LinkedIn…).
6. **Zasady:** ile CV w partii, co wstrzymać (portfolio, wideo), forma zwracania się.

**Pytaj o wszystko z listy i nie zgaduj.** Tego, co wynika z CV, nie wpisuj po cichu: pokaż i poproś o potwierdzenie. Gdy osoba nie chce odpowiedzieć albo pytanie jej nie dotyczy, wpisz `null`. Na koniec pokaż całą listę odpowiedzi i poproś o sprawdzenie.

Zapisz odpowiedzi:

| Gdzie                                      | Co                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| `pytania.json` → bank odpowiedzi           | odpowiedzi na pytania z formularzy; potem `python3 scripts/agent/new_person.py bank` |
| `form-guide.md`, tabela „Dane”             | te same wartości, dla małego modelu, który wypełnia formularze                       |
| `form-data.json`, `candidate-sources.json` | dane kontaktowe, konto, arkusz                                                       |
| `preferencje.md`                           | zasady: gdzie, co, na pewno nie                                                      |

Bank widać w panelu (sekcja „Bank odpowiedzi”); osoba może tam wszystko poprawić. Nowe pytania z formularzy zadajesz później przez `ask` (rozdział 06), a odpowiedź sama trafia do banku. Dzięki temu nikt nie pyta dwa razy o to samo.

Danych wrażliwych, np. o zdrowiu lub orzeczeniu, nie zbieraj na zapas.

Zaproponuj sam listę stanowisk A/B/C na podstawie CV, po polsku i angielsku, 30–80 nazw, i poproś o poprawki. To od niej zależy, ile ofert znajdziesz.

## 5. Wyszukiwanie: `.data/szukanie.json`

- Miasta w adresach portali: małe litery, bez polskich znaków. Każde miasto osobno.
- `pracuj`: ustaw filtry na pracuj.pl w przeglądarce (miasto, praca zdalna, poziom stanowiska) i skopiuj część adresu od `/praca`. `et` to poziomy stanowisk; dla osoby doświadczonej wybierz wyższe.
- `rocketjobs.categories`, `olx.categories`: kategorie z adresów tych portali, które pasują do listy stanowisk.
- `include`: fragmenty słów z listy A/B/C, bez polskich znaków. `exclude`: poziomy, zawody i języki, które odpadają. Filtr ma być szeroki, resztę oceniasz sam.

Sprawdź: `python3 scripts/agent/search_portals.py .data/work/pusty.json .data/work/proba.json` (w `pusty.json` wpisz `{}`). Każdy portal powinien zwrócić ogłoszenia, a „puste strony” mają być bliskie 0.

## 6. Arkusz

1. Osoba wgrywa `.data/work/arkusz-startowy.xlsx` na **swój** Dysk Google i wybiera „Otwórz w Arkuszach Google”, potem Plik → „Zapisz jako Arkusze Google”. Możesz to zrobić za nią, gdy masz dostęp do jej Dysku.
2. Wpisz ID i adres arkusza do `candidate-sources.json`.
3. Zrób eksport i sprawdź obie zakładki (rozdział 03). Arkusz startowy ma kolumny A–R i A–W, dokładnie takie, jakich używają skrypty. Nie zmieniaj ich kolejności.

## 7. Konta

Osoba sama loguje się w Chrome: Google, pracuj.pl, OLX. Potem wykonaj próbę z rozdziału [02](02-konfiguracja.md) („Próba narzędzi”). Najważniejsze: konektory Gmail i Drive muszą pokazywać **jej** konto, a dane na koncie pracuj.pl (imię, telefon, e-mail) zgadzać się z `form-data.json`.

Zapisz w `accounts.md`, gdzie i jak się loguje (np. „Kontynuuj z Google”), bez haseł. Zapytaj, czy jej profil na pracuj.pl ma stare CV, i nie usuwaj niczego bez zgody.

## 8. Kontrola i pierwsze CV

```bash
python3 scripts/agent/new_person.py check
```

`GOTOWE` oznacza komplet. Potem:

1. Pokaż osobie panel: gdzie jest CV, przyciski, pytania i bank odpowiedzi.
2. Zrób **jedno próbne CV** do prawdziwej oferty (rozdział 05) i pokaż PDF. Zapytaj o wygląd, zdjęcie, ton profilu i fakty. Popraw `cv.json`, zanim zrobisz partię.
3. Pierwsza partia: najwyżej 5 ofert. Po decyzjach w panelu dopisz do `preferencje.md`, co osoba poprawiała i odrzucała.
4. Pierwszą wysyłkę przejdź pojedynczo, bez równoległych formularzy, ale już z małym i średnim modelem. Od drugiej partii wysyłaj falami (rozdział 07).

Dalej pracujesz według rozdziałów 01–12 i 15.
