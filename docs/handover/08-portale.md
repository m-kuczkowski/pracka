# 08. Portale

Najnowsze wskazówki są w panelu: `npm run -s review -- portal get <adres>`. Wskazówki zapisane dla `traffit.com` działają też dla `firma.traffit.com`. Nowa osoba dostaje zestaw startowy z [portale.json](szablony/portale.json) (`new_person.py portals`). Nową, ogólną wskazówkę dopisz także tam, bez nazw firm, do których ktoś aplikował. Poniżej stan z przekazania. Po każdej zmianie zachowania portalu dopisz notatkę.

## pracuj.pl

- Logowanie Google na koncie kandydatki; sesja jest w Chrome.
- Formularz: `/aplikowanie/formularz/<nr>`. Ostatnie CV jest wstawione domyślnie: „Więcej” → „Usuń z formularza” → wgraj właściwe.
- Wybierz „Pomiń wiadomość”; domyślna wiadomość dokleja dane. Sprawdź stan radia skryptem.
- Konto mieści **6 plików CV**. Przy siódmym otwiera się okno limitu; „Usuń” działa od razu i nowe CV wgrywa się samo. Usuwa tylko główny agent, za zgodą.
- „Ups, coś poszło nie tak” na adresie formularza = firma ma własny: `/aplikowanie/formularz-pracodawcy/<nr>` → „Kontynuuj aplikowanie” (nowa karta).
- Krok 2 (pytania, eRecruiter) kończ w tej samej sesji. Po powrocie wysyłka zwraca błąd dostarczenia.
- Pola pensji w kroku 2 często przyjmują tylko cyfry.
- Opcjonalną zgodę na zapis danych w pracuj.pl odrzuć. Sukces: „Dziękujemy” (`er=1`).

## eRecruiter (form.erecruiter.pl, system.erecruiter.pl)

- CV bywa wstawione z poprzedniej aplikacji: „Zmień plik”.
- Listy „Wybierz” to przyciski z opcjami; klikaj myszą. Checkboxy też klikaj myszą, skrypt zaznacza je niewidocznie.
- Starsza wersja miewa obowiązkowe pytanie o akceptację widełek.
- Po „Wyślij” może się pojawić propozycja Konta Kandydata: „Nie, dziękuję”. Dopiero potem jest strona z podziękowaniem.
- Sukces: „Dziękujemy za wypełnienie formularza”.

## OLX

- Kandydatka jest zalogowana. „Aplikuj” to link `a`:

```js
const a = [...document.querySelectorAll('a')].find(
  (x) => x.innerText.trim() == 'Aplikuj' && x.offsetParent,
);
if (a) a.click();
[document.title, !!a];
```

- Imię, nazwisko, telefon (9 cyfr) → przy CV „Zmień” → wgraj plik do ukrytego pola → sprawdź nazwę → „Aplikuj”.
- Konto trzyma jedno CV, więc wysyłaj oferty OLX **po kolei**, nie równolegle.
- Po „Aplikuj” zgłoszenie już poszło. Potem 3 nieobowiązkowe pytania (start, doświadczenie, kwota netto); można odpowiedzieć z banku.
- „Zapisz moje dane” odznaczone. Import CV do profilu pomiń. Część ofert przenosi do eRecruiter.

## RocketJobs

- „Aplikuj” → okno: imię i nazwisko, e-mail, PDF do 5 MB. „Zakładam profil Rocket ID” zostaw odznaczone. Część ofert wymaga profilu i regulaminu: zgoda kandydatki; link aktywacyjny przychodzi e-mailem.
- Czasem reCAPTCHA (kandydatka) lub przekierowanie do formularza firmy.
- Sukces: „Gotowe! Twoja aplikacja została wysłana”.

## praca.pl

- „Aplikuj teraz” → e-mail i obowiązkowy regulamin, który zakłada konto bez hasła → potrzebna zgoda.
- Dwa pola plików: CV do „Dodaj CV”, nie do „Dodaj inny plik”.
- „Kontynuuj aplikowanie” otwiera eRecruiter w nowej karcie. Tytuł może się różnić od ogłoszenia; porównaj numer referencyjny.

## Pozostałe

| Portal                           | Konto     | Uwagi                                                                                                                                                       |
| -------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ashby                            | nie       | jedna strona; CV do „Resume”, nie „Autofill”; przyciski Yes/No klikaj; sukces: zielony pasek                                                                |
| Greenhouse                       | nie       | telefon: kraj Poland, potem numer; listy: wpisz i Enter; czasem kod z e-maila (wpisuje kandydatka)                                                          |
| Workable                         | nie       | na końcu bywa „Verify you are human”                                                                                                                        |
| Lever                            | nie       | hCaptcha czasem; sprawdź nazwę pliku przy polu                                                                                                              |
| Breezy                           | nie       | adres oferty + `/apply`; CV najpierw, potem popraw historię pracy; imię, e-mail, telefon wpisz kliknięciem; klauzula obowiązkowa; sukces `/apply/submitted` |
| SmartRecruiters                  | nie       | shadow DOM; drugi krok z pytaniami i zgodami: tylko ta rekrutacja                                                                                           |
| Traffit                          | nie       | listy trzeba otworzyć i kliknąć; pensja tylko cyfry; bywa ukryta zgoda                                                                                      |
| Elevato                          | nie       | „Dostępność” jest obowiązkową listą; jedyny checkbox to przyszłe rekrutacje (pusty); błąd po wysłaniu → `unclear`                                           |
| Recruitee                        | nie       | bywa pytanie wideo i pytania opisowe                                                                                                                        |
| ApplyToJob (JazzHR)              | nie       | czasem „Human Check”                                                                                                                                        |
| Manatal (careers-page.com)       | nie       | obowiązkowy regulamin → zgoda                                                                                                                               |
| BambooHR                         | nie       | reCAPTCHA na końcu                                                                                                                                          |
| TestedRecruits                   | nie       | „Apply Now” = akceptacja regulaminu; potem ok. 1 h testu dla kandydatki                                                                                     |
| GoWork                           | nie       | „Aplikuj bez konta”; obowiązkowy regulamin → zgoda                                                                                                          |
| Lidl (SAP easyapply)             | bez hasła | rejestracja → zgoda; na końcu CAPTCHA; widoczność profilu: tylko te stanowiska                                                                              |
| Workday, SuccessFactors, Avature | **tak**   | `WYMAGA KONTA`; po założeniu przez kandydatkę wypełniasz w jej sesji                                                                                        |
| Indeed, LinkedIn Easy Apply      | **tak**   | nie obchodź logowania                                                                                                                                       |

## Gdy portal wymaga konta

„Kontynuuj z Google” na koncie kandydatki jest w porządku po jej zgodzie na założenie konta. Hasło zawsze ustawia ona. Zatrzymaj się na polu hasła, zostaw kartę, powiedz, co wpisać.
