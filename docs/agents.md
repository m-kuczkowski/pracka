# Wspólny proces rekrutacji

## Konfiguracja prywatna

Przed uruchomieniem odczytaj z prywatnej konfiguracji adres Gmail kandydatki, adres arkusza, folder CV oraz sposób uwierzytelnienia do wspólnej rezerwacji. Obaj agenci korzystają z tego samego konta kandydatki. Przed logowaniem lub rejestracją sprawdź prywatny rejestr kont i aktywną sesję. Jeżeli portal obsługuje „Kontynuuj z Google”, wybierz zweryfikowane konto kandydatki. Zgody marketingowe oraz udostępnianie profilu są opcjonalne i powinny pozostać odznaczone. Akceptuj tylko obowiązkowy regulamin po spełnieniu wymagań narzędzia dotyczących potwierdzenia. Nie obchodź CAPTCHA ani zabezpieczeń. CV, hasła, prywatne adresy i identyfikatory arkusza przechowuj poza repozytorium.

## Wyszukiwanie

Obaj agenci widzą całą listę. Szukaj aktywnych ofert w Bydgoszczy, Wrocławiu i zdalnych w Polsce. Priorytetem jest rejestracja medyczna, następnie recepcja, administracja i obsługa klienta. Preferuj pełny etat, umowę o pracę i wdrożenie. Sprawdzaj identyfikator i URL ogłoszenia, a między portalami także pracodawcę, stanowisko, lokalizację i podobieństwo treści. Dopisz nowe rekordy do „Znalezione oferty” i zachowaj istniejące ID. Używaj oryginalnych faktów z CV i kieruj gotowe aplikacje do zatwierdzenia.

## Aplikowanie

1. Zweryfikuj, czy oferta nadal jest aktywna i czy zatwierdzenie obejmuje tę ofertę i wersję CV. Sprawdź historię aplikacji.
2. Przed otwarciem formularza pobierz rezerwację we wspólnym mechanizmie. Musi on w jednej sekcji blokowanej sprawdzić stan po trwałym ID oferty i zapisać w arkuszu agenta, czas oraz identyfikator rezerwacji. Ponowny odczyt po zwykłej ręcznej edycji komórki nie zastępuje tej operacji. Jeśli mechanizm jest niedostępny, zatrzymaj wysyłkę.
3. Wypełnij formularz w narzędziu obsługi przeglądarki i załącz zatwierdzone CV. Gdy brakuje odpowiedzi, poproś kandydatkę o informację. Przed kliknięciem wyślij odnotuj rozpoczęcie wysyłki w mechanizmie rezerwacji.
4. Po potwierdzeniu portalu zapisz status „Wysłano”, dokładną wersję CV i potwierdzenie w prywatnym rejestrze. Gdy wynik jest nieznany, użyj statusu „Do weryfikacji” i sprawdź historię portalu lub pocztę przed ponowieniem. Rezerwacja po rozpoczęciu wysyłki nie może automatycznie zwolnić oferty do kolejnej próby.

Mechanizm rezerwacji i prywatna konfiguracja wymagają wdrożenia przed włączeniem wysyłek z obu agentów.

## Instalacja rezerwacji

W jednym projekcie Apps Script wklej `apps-script/Reservations.gs`, ustaw właściwość skryptu `SPREADSHEET_ID` i dodaj nagłówek `Rezerwacja wysyłki` w pustej kolumnie zakładki „Znalezione oferty”. Udostępnij obu agentom tę samą funkcję `updateReservation` przez uwierzytelnione wywołania Apps Script API. Użyj wdrożenia API executable i wspólnego standardowego projektu Google Cloud dla skryptu oraz klienta OAuth. Ogranicz dostęp do upoważnionego konta.

Wywołania przyjmują `{offerId, agent, token, action}`. Użyj `codex` lub `claude` i nowego lokalnie wygenerowanego UUID dla każdej próby. Zachowaj token do rozliczenia tej próby. Kolejność to `reserve`, `start` bezpośrednio przed wysyłką, następnie `sent` po potwierdzeniu lub `review` przy niepewnym wyniku. Kliknij wyślij wyłącznie po jednoznacznej odpowiedzi `{ok:true,state:"sending"}` z operacji `start`. Jeśli odpowiedź zginie lub wywołanie zwróci już stan `sending`, wstrzymaj próbę i sprawdź historię. Użyj `release` tylko przed `start`. Rezerwacja przed rozpoczęciem wygasa po 15 minutach. Stan `sending`, `review` lub `sent` blokuje następne rezerwacje bezterminowo. Rozlicz wynik osobno w rejestrze „Aplikacje”. Żaden agent ani Dot nie powinien edytować kolumny rezerwacji bezpośrednio.
