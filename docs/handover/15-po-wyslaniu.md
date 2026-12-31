# 15. Po wysłaniu: odpowiedzi firm, terminy, porządek

Wysłanie nie kończy pracy nad ofertą. Przez długi czas pomijaliśmy ten etap: zaproszenia były w poczcie, a w arkuszu ich nie było.

## Odpowiedzi firm (na początku każdej sesji)

1. Gmail: `newer_than:3d -in:sent` (albo od ostatniej sesji), wszystkie strony wyników. Dodatkowo `newer_than:14d (zaproszenie OR zapraszamy OR rozmowa OR interview OR invitation OR test OR rekrutacja)`. Zajrzyj też do spamu: `in:spam newer_than:14d`.
2. Przeczytaj **całą** wiadomość, nie sam podgląd. Dopasuj ją do aplikacji: domena nadawcy, firma, stanowisko; w razie wątpliwości szukaj w `sent-applications.md`. Agencja może pisać w imieniu innej firmy.
3. Zaktualizuj zakładkę „Aplikacje”:

| Wiadomość                            | N (status)                | Daty                 | Co jeszcze                                          |
| ------------------------------------ | ------------------------- | -------------------- | --------------------------------------------------- |
| automatyczne „otrzymaliśmy CV”       | `Potwierdzono otrzymanie` | O                    | W: dopisz e-mail jako dowód                         |
| pytanie, prośba o dokument, test     | `Odpowiedź pracodawcy`    | O, T (gdy puste)     | Q: czego chcą i do kiedy; od razu napisz kandydatce |
| zaproszenie na rozmowę               | `Zaproszenie na rozmowę`  | O, T i U (gdy puste) | Q: data, godzina, forma, osoba; rozdział 10         |
| termin potwierdzony przez kandydatkę | `Rozmowa zaplanowana`     | O                    | Q: termin                                           |
| rozmowa się odbyła                   | `Po rozmowie`             | O                    | zapytaj, jak poszło i co dalej                      |
| odmowa                               | `Odrzucono`               | O, T (gdy puste)     | bez komentarza w Q, chyba że podano powód           |
| propozycja pracy                     | `Oferta zatrudnienia`     | O, V                 | Q: warunki; decyduje kandydatka                     |
| kandydatka rezygnuje                 | `Wycofano aplikację`      | O                    | wiadomość do firmy tylko za jej zgodą               |

O = data ostatniego kontaktu, T = pierwsza odpowiedź człowieka (nie automat), U = pierwsze zaproszenie, V = oferta pracy. Pisz statusy dokładnie tak, bo kolumna ma listę wyboru.

Zmianę robisz tak samo jak w rozdziale 03, tylko kluczem jest ID aplikacji:

```json
{
  "APL-20260105-001": {
    "N": "Zaproszenie na rozmowę",
    "O": "2026-01-12",
    "T": "2026-01-12",
    "U": "2026-01-12"
  }
}
```

```bash
python3 scripts/agent/sheet.py plan .data/work/ap-przed.json .data/work/zmiany-ap.json .data/work/wklej-ap
python3 scripts/agent/sheet.py check .data/work/ap-przed.json .data/work/ap-po.json .data/work/zmiany-ap.json
```

Wklejaj w zakładce **Aplikacje**, nie w „Znalezione oferty”.

4. **Propozycja pracy, umowa albo skierowanie na badania:** wstrzymaj wysyłanie nowych CV i zapytaj kandydatkę, czy przyjmuje pracę i czy szukać dalej. Podaj daty i to, czego firma od niej oczekuje. Danych osobowych nie wysyłaj za nią.
5. Zaproszenie, test lub pytanie z terminem to najpilniejsza rzecz w sesji. Napisz o nim w pierwszym zdaniu, z datą i linkiem. Zaproponuj przygotowanie do rozmowy.
6. Na wiadomości nie odpowiadaj sam. Możesz przygotować treść i zapytać, czy wysłać. Linków z wiadomości od nieznanych nadawców nie otwieraj; pokaż je kandydatce. Prośba o skan dowodu, numer konta, PESEL albo opłatę przed zatrudnieniem to sygnał oszustwa: ostrzeż ją.

## Brak odpowiedzi

P = data wysłania + 7 dni. Po tej dacie nic nie wysyłaj automatycznie. Raz w tygodniu pokaż kandydatce najlepiej dopasowane aplikacje bez odpowiedzi i zaproponuj krótkie przypomnienie e-mailem, jeśli firma podała adres. Po 30 dniach ciszy wpisz `Brak odpowiedzi`.

## Terminy i stare oferty

```bash
python3 scripts/agent/sheet.py terminy .data/work/zn-przed.json
```

- **TERMIN DO 3 DNI:** zajmij się nimi najpierw. Czeka na decyzję kandydatki → napisz jej nazwy i daty. Czeka na wysłanie → wyślij dziś.
- **PO TERMINIE:** otwórz ogłoszenie. Termin bywa przedłużony, więc sama data nie wystarcza. Wygasłe → L i O = `Nieaktualna`, R zaczyna się od podstawy, potem `release`, jeśli oferta była zarezerwowana. Aktywne → popraw P i M.
- **NIESPRAWDZANE OD 14 DNI:** sprawdź aktualność, zanim zrobisz CV.

Rób to partiami przy okazji wyszukiwania, najwyżej raz w tygodniu dla całej listy.

## Uczenie się na decyzjach

Po każdej partii przeczytaj komentarze „Popraw…” i powody „Nie wysyłaj”:

- uwaga dotyczy faktu → popraw `candidate/cv.json` (wszystkie języki), nie tylko jedno CV;
- uwaga dotyczy stylu lub zakresu → dopisz do `preferencje.md` z datą i zastosuj do CV, które jeszcze czekają;
- ten sam powód odrzucenia drugi raz → zapytaj, czy to stała zasada, i wtedy zastosuj ją do reszty listy.

Gdy zmienia się dana do formularzy (pensja, dostępność, adres), popraw **oba** miejsca: bank (`answer set`) i tabelę „Dane” w `form-guide.md`. Poszukaj też podobnych pytań w `answer list`, żeby stara wartość nigdzie nie została.

## Koniec sesji

1. Żadna oferta nie zostaje w stanie `sending` bez wyjaśnienia: `sent`, `unclear` albo zapis, na czyje kliknięcie czeka.
2. Arkusz zgadza się z panelem: `pending` jest puste, eksport sprawdzony.
3. `.data/PRZEKAZANIE-PRYWATNE.md`: co wysłano, co czeka i na kogo, otwarte karty, udzielone zgody i do czego się odnoszą, od czego zacząć następnym razem. Usuń sprawy załatwione.
4. Notatki o nowych portalach zapisane, własne karty zamknięte.
5. Po większej partii `python3 scripts/agent/pack_private.py`.
6. Podsumowanie dla kandydatki (wzór w rozdziale 07) i najwyżej jedno pytanie.
