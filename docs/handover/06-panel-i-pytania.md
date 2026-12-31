# 06. Panel akceptacji i pytania do kandydatki

Panel `http://127.0.0.1:4319` pokazuje kandydatce CV, listę zmian, ryzyka i odpowiedzi do formularza. Ona wybiera „Akceptuj”, „Popraw…” albo „Nie wysyłaj”. **Bez „Akceptuj” nic nie wychodzi.**

## Druga kopia panelu na tym samym komputerze

Każda kopia repozytorium ma własne dane w `.data/review/`. Gdy port 4319 zajmuje inna kopia, uruchom swój panel w tle: `npm run review -- serve --port 4320 --no-open` i podaj kandydatce ten adres.

Jednej osoby nie prowadź na stałe w dwóch kopiach: druga nie wie, co wysłała pierwsza. Jeśli coś wyszło z kopii testowej, przenieś do głównej od razu, gdy nikt na nich nie pracuje: folder `.data/review/<ID>`, plik CV z `.data/cv/`, wiersz z `sent-applications.md` i wiersz z tabeli „CV do ofert” w `form-guide.md`. Potem `start <ID>` w głównej kopii musi odmówić (`state:sent`).

## Dodanie partii

Oferta musi już być w arkuszu.

```bash
python3 scripts/agent/cv_add.py .data/cv/build/b0105 .data/work/zn-przed.json --dry-run
python3 scripts/agent/cv_add.py .data/cv/build/b0105 .data/work/zn-przed.json
```

Pierwsze polecenie pokazuje, co zostanie dodane; porównaj firmę i stanowisko z ID. Drugie dla każdej oferty robi `reserve`, potem `add`, dopisuje CV do tabeli w `form-guide.md` i tworzy `zmiany.json` do arkusza (status „Oczekuje na zatwierdzenie”). Wklej je według rozdziału 03. Po częściowej odmowie usuń przyczynę i uruchom polecenie jeszcze raz: oferty, które już czekają w panelu, są rozpoznawane, a `zmiany.json` uzupełniany.

Panel przyjmuje tylko linki `https`. Przy innym linku skrypt ostrzega i dodaje CV bez niego; podaj go wtedy na czacie.

Jedna oferta ręcznie:

```bash
npm run -s review -- reserve OF-20260105-004
```

```bash
npm run -s review -- add OF-20260105-004 --cv ".data/cv/CV Imię Nazwisko - PRZYKLAD BIURO.pdf" --company "Przykład Sp. z o.o." --title "Koordynatorka biura" --url "https://…" --summary "Zdalna praca biurowa blisko Twojego doświadczenia" --change "Organizacja biura na pierwszym planie" --change "Profil napisany pod to stanowisko" --change "Kompetencje ułożone pod wymagania" --risk "Brak Enovy" --answer "Dlaczego chcesz u nas pracować?::…"
```

`reserve` zwraca też stan. `reserved` = możesz pracować; `prepared` = CV jest już w panelu; `sent` = ta oferta została już wysłana, nie rób jej drugi raz.

Rezerwacja trwa 15 minut. Dla dużej partii rezerwuj oferty tuż przed `add`, a przed długą analizą ponów `reserve`.

Odpowiedzi opisowe do formularza (np. „Dlaczego aplikujesz?”) daj do `answers.json` w folderze partii. Kandydatka zatwierdza je razem z CV i trafiają do banku.

Na koniec napisz: ile CV czeka, które mają bliski termin, jakie są ryzyka wspólne dla partii, i że ma napisać „Gotowe, wysyłaj”.

## Odbiór decyzji

Po „Gotowe, wysyłaj”:

```bash
npm run -s review -- pending
npm run -s review -- wait --timeout 0.1
```

`pending` daje decyzje, `wait` także odpowiedzi na pytania (`answers`). **Każda odpowiedź przychodzi przez `wait` tylko raz**; zapisz ją od razu. Także `wait --offer <ID>` oddaje odpowiedzi do **innych** ofert, więc zawsze przeczytaj całą listę `answers`. Później znajdziesz ją przez `answer list`.

Sprawdź też, które CV nie mają decyzji, i powiedz o nich. Nie wysyłaj ich.

Najpierw przeczytaj wszystkie komentarze i powody: jedna uwaga często dotyczy całej partii (rozdział [15](15-po-wyslaniu.md), „Uczenie się na decyzjach”).

| Decyzja       | Kolejność                                                                                  |
| ------------- | ------------------------------------------------------------------------------------------ |
| zaakceptowana | arkusz „Zatwierdzona” → kontrola eksportem → `ack` → wysyłka                               |
| do poprawy    | arkusz „Do poprawy” → `ack` → nowe CV → `add` z tym samym ID → „Oczekuje na zatwierdzenie” |
| odrzucona     | arkusz „Oferta odrzucona” + powód → `ack` → `release`                                      |

```bash
python3 scripts/agent/review_many.py ack 20260105-004 20260105-007
```

`ack` przed zmianą w arkuszu jest błędem: panel uzna, że arkusz jest aktualny.

## Pytania do kandydatki

Zanim zapytasz, szukaj odpowiedzi: 1) tabela „Dane” w `form-guide.md`, 2) `npm run -s review -- answer get "<pytanie>"`, 3) oryginalne CV.

`answer get` zwraca podobne pytania z oceną `score`. Sprawdź treść: „wynagrodzenie na pół etatu” to nie to samo co „wynagrodzenie”.

| Rodzaj pytania                                              | Co robić                                                                              |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| fakt (lata doświadczenia, data, kwota, narzędzie, gotowość) | brak odpowiedzi → `ask`, nigdy nie zgaduj                                             |
| opisowe (dlaczego my, opisz sytuację)                       | napisz z faktów CV; jeśli potrzebna jest prawdziwa historia, której nie znasz → `ask` |
| zgoda, regulamin                                            | pytanie na czacie (rozdział 01)                                                       |
| nieobowiązkowe                                              | pomiń                                                                                 |

```bash
npm run -s review -- ask "Przykład (logistyka, zdalnie): 1) Ile lat pracowałaś przy imporcie lub eksporcie? 2) Które dokumenty sama przygotowywałaś: faktury, listy pakowe, świadectwa pochodzenia, żadne?" --offer OF-20260105-004 --context "Przykład, Junior Logistics Specialist"
```

Dobre pytanie: zaczyna się od firmy, jest po polsku, ma ponumerowane części, podaje opcje z formularza i kwoty z ogłoszenia. Jedno pytanie na ofertę, nie pięć osobnych.

Pytania pilne (termin dziś lub jutro) zadaj też na czacie. Po zadaniu dopisz w arkuszu `CZEKA NA ODPOWIEDZI w panelu. ` i pracuj nad innymi ofertami.

Fakty potwierdzone na czacie zapisz: `npm run -s review -- answer set "<pytanie>" "<odpowiedź>"`, a często używane dopisz do tabeli „Dane” w `form-guide.md`.

Odpowiedź kandydatki wpisuj w formularz tak, jak ją podała. Jeśli kłóci się z CV (np. „3 lata” przy dwóch w CV), dopytaj przed wysłaniem.
