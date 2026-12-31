# 11. Jedna oferta od początku do końca

Dane są zmyślone. Wszystkie polecenia uruchamiaj z katalogu głównego repo. Dziś jest 5 stycznia, partia nazywa się `b0105`.

**1. Stan wyjściowy**

```bash
npm run -s review -- status
python3 scripts/agent/sheet.py read latest "Znalezione oferty" .data/work/zn-przed.json
```

**2. Znalezienie.** `pracuj-search.js` pokazuje „Koordynatorka biura | Przykład Sp. z o.o. | 2026-02-01 | 6000–7000 zł | true | Z”. Numeru nie ma w arkuszu.

**3. Szczegóły.** `pracuj-details.js` z numerem oferty: `exp: false`, `one: "true"`. Treść: korespondencja, umowy, Excel, mile widziana Enova, UoP, zdalnie.

**4. Ocena.** Bez sprzedaży, język i umowa w porządku. Enova to ryzyko. Przygotowujemy.

**5. Wiersz.** Zapisz ofertę w `.data/work/nowe.json` (wzór w rozdziale 04).

```bash
python3 scripts/agent/new_rows.py .data/work/zn-przed.json .data/work/nowe.json .data/work/nowe
LANG=en_US.UTF-8 pbcopy < .data/work/nowe/nowe.tsv
```

Wklej od podanej komórki, zrób nowy eksport i sprawdź:

```bash
python3 scripts/agent/sheet.py read latest "Znalezione oferty" .data/work/zn-z-nowymi.json
python3 scripts/agent/sheet.py check-new .data/work/zn-przed.json .data/work/zn-z-nowymi.json .data/work/nowe/nowe-z-id.json
```

Wiersz ma ID `OF-20260105-004`.

**6. Rezerwacja, przed pisaniem CV:**

```bash
python3 scripts/agent/review_many.py reserve 20260105-004
```

`OK` → dalej. `ODMOWA` → przeczytaj powód, weź następną ofertę.

**7. CV.** Najpierw pytania z formularza, jeśli są widoczne: `answer get`, w razie potrzeby `ask`. Potem linia w `.data/cv/build/b0105/spec.txt` (wzór w rozdziale 05) i:

```bash
python3 scripts/agent/cv_build.py .data/cv/build/b0105
```

`OF-20260105-004 CV … - PRZYKLAD BIURO.pdf 2 str.` Otwórz PDF i przeczytaj.

**8. Panel i arkusz:**

```bash
python3 scripts/agent/cv_add.py .data/cv/build/b0105 .data/work/zn-z-nowymi.json --dry-run
python3 scripts/agent/cv_add.py .data/cv/build/b0105 .data/work/zn-z-nowymi.json
python3 scripts/agent/sheet.py plan .data/work/zn-z-nowymi.json .data/cv/build/b0105/zmiany.json .data/work/wklej
```

Wklej bloki, nowy eksport, `sheet.py check`.

Do kandydatki: „W panelu czeka 1 CV: Przykład, Koordynatorka biura (do 1.02). Ryzyko: brak Enovy. Gdy zdecydujesz, napisz: Gotowe, wysyłaj.”

**9. „Gotowe, wysyłaj”.** `pending` pokazuje `accept` i `sheetStatus: Zatwierdzona`. Wpisz do arkusza L i M, sprawdź eksportem, potem:

```bash
python3 scripts/agent/review_many.py ack 20260105-004
```

**10. Formularz.** Zgoda na usuwanie wysłanych CV: pytasz raz na partię. Karta `https://www.pracuj.pl/aplikowanie/formularz/1000000000`, `tabId` 123456.

```bash
python3 scripts/agent/form_tasks.py pracuj 20260105-004 123456 "Przykład Sp. z o.o." "Koordynatorka biura" .data/work/zadania
```

Mały model: `GOTOWE CV … - PRZYKLAD BIURO.pdf`. Średni model: `OK`. Twój zrzut się zgadza.

Przy większej liczbie ofert zamiast tego kroku robisz falę: jedna lista, wszystkie karty i subagenci naraz (rozdział [07](07-wysylka.md), „Fala”).

**11. Wysłanie:**

```bash
python3 scripts/agent/review_many.py start 20260105-004
```

`OK sending` → klikasz „Wyślij formularz”. Krok 2 pyta o oczekiwania brutto → wartość z tabeli Dane. „Dziękujemy”.

```bash
python3 scripts/agent/review_many.py sent 20260105-004
```

**12. Zapis.** Gmail: jest „Twoja aplikacja jest już u pracodawcy”. Świeże eksporty obu zakładek, `odpowiedzi.json`, potem:

```bash
python3 scripts/agent/applied_rows.py .data/work/zn-przed.json .data/work/ap-przed.json .data/work/po-wysylce --answers .data/work/odpowiedzi.json 20260105-004
```

Wklej `aplikacje.tsv` do „Aplikacje”, `zmiany.json` przez `plan`, sprawdź `check`. Zamknij kartę formularza. Napisz podsumowanie.
