# 09. Zakładka „Szwajcaria”

**Tylko dla osoby, która szuka też pracy w Szwajcarii i ma w arkuszu taką zakładkę.** W innym przypadku pomiń.

Osobny proces. **Nie używaj** `reserve`, `add`, `start` ani panelu i niczego nie wysyłaj: kandydatka aplikuje sama.

## Kolejna dziesiątka

1. Weź 10 kolejnych wierszy bez statusu „Zaaplikowano”. Otwórz linki z kolumny G i sprawdź, czy są aktywne. Nieaktywne zgłoś.
2. Dla każdej oferty napisz krótkie streszczenie **z linkiem**: firma, stanowisko, miejsce, wymiar, zadania, wymagania, języki, termin, ryzyka.
3. Przygotuj dla każdej **CV i list motywacyjny**, oba w PDF.
4. Wyślij pliki w rozmowie i poczekaj.

## Język

| Ogłoszenie                                 | Dokumenty                                                |
| ------------------------------------------ | -------------------------------------------------------- |
| po angielsku i niemiecki nie jest wymagany | angielski                                                |
| po niemiecku albo niemiecki jest wymagany  | niemiecki; poziom z CV podany otwarcie, „wciąż się uczę” |

W niemieckim liście jedno krótkie, mądre zdanie: obecny poziom, uczę się codziennie, z dnia na dzień jest lepiej, zależy mi na tym języku. Pisownia szwajcarska (`ss` zamiast `ß`).

## Obowiązkowe informacje

W CV i liście (dokładne wartości w `preferencje.md` albo `PRZEKAZANIE-PRYWATNE.md`):

- miejsce zamieszkania i status zameldowania,
- numer telefonu w Szwajcarii,
- gdzie kandydatka jest teraz i jak się z nią kontaktować.

## Tworzenie plików

CV: `spec.txt` z językiem `en` albo `de` i `cv_build.py`; list: `cv_letter.py` (rozdział 05). Dodatkowe informacje, np. drugi telefon, wpisz w `contactExtra` danej wersji językowej w `cv.json`.

Starsze dane mają własny generator: `.data/tools/cvgen_ch.py <wariant.json> <cv.html> <list.html>`. Wariant ma pola jak zwykłe CV oraz `lang` (`en`/`de`) i `letter`: `to`, `date`, `subject`, `salutation`, `body` (akapity). Gotowe przykłady: `.data/cv/ch/b01/`. PDF z Chrome:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --user-data-dir=/tmp/hl --print-to-pdf="wynik.pdf" "file:///pełna/ścieżka/plik.html"
```

Data w liście = dzień wysłania. Gdy wracasz do starszej partii, odśwież daty i sprawdź aktywność ofert.

## Polecenia

- „Wysłałam wszystko, zmień statusy” → L = `Zaaplikowano` **tylko** dla ofert z ostatniej partii, które były aktywne.
- „…i przygotuj kolejne 10 ofert” → to samo i nowa partia.
- Bez takiego polecenia nie zmieniaj statusów.
