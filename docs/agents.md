# Wspólny proces rekrutacji

## Konfiguracja prywatna

Przed uruchomieniem odczytaj z prywatnej konfiguracji adres Gmail kandydatki, adres arkusza, folder CV oraz sposób uwierzytelnienia do wspólnej rezerwacji. Obaj agenci korzystają z tego samego konta kandydatki. Przed logowaniem lub rejestracją sprawdź prywatny rejestr kont i aktywną sesję. Jeżeli portal obsługuje „Kontynuuj z Google”, wybierz zweryfikowane konto kandydatki. Zgody marketingowe oraz udostępnianie profilu są opcjonalne i powinny pozostać odznaczone. Akceptuj tylko obowiązkowy regulamin po spełnieniu wymagań narzędzia dotyczących potwierdzenia. Nie obchodź CAPTCHA ani zabezpieczeń. CV, hasła, prywatne adresy i identyfikatory arkusza przechowuj poza repozytorium.

## Prywatne źródła profilu i kryteriów wyszukiwania

Przed każdym przebiegiem odczytaj dwa dokumenty z prywatnego Dysku kandydatki: oryginalne CV w PDF i plik Markdown z listą stanowisk. Ścieżki lub identyfikatory pobierz z lokalnej konfiguracji `.data/candidate-sources.json` albo odszukaj pliki na upoważnionym koncie Drive według nazw `CV … PLpl.pdf` i `stanowiska_codex_….md`. Jeśli pasuje więcej niż jeden dokument, zweryfikuj wersję z operatorem. Zachowaj plik PDF jako źródło faktów o zatrudnieniu, datach, językach i umiejętnościach. Traktuj Markdown jako zatwierdzony zakres poszukiwań i wskazówki oceny. Gdy źródła różnią się w faktach, priorytet ma CV. Rozbieżności odnotuj do potwierdzenia.

Szukaj według rodzin i priorytetów A/B/C z aktualnego Markdown, stosując polskie i angielskie warianty tytułów. Uwzględniaj też kierunki spoza medycyny, m.in. operacje, finanse, HR, analizę danych, logistykę i role wielojęzyczne. Dopuszczaj Associate, Specialist i Mid, jeśli zakres obowiązków i wymagania mają pokrycie w CV. Oceniaj zakres i daty poszczególnych stanowisk, bez sumowania nakładających się okresów. Zapisuj ryzyka i braki przy ofercie. Przygotowuj dopasowane CV dla realistycznych ofert zgodnie z zasadami zatwierdzania i rezerwacji poniżej. Prywatnych plików, ich odnośników i danych kandydatki nie publikuj w repozytorium.

## Wyszukiwanie

Obaj agenci widzą całą listę. Szukaj aktywnych ofert w Bydgoszczy, Wrocławiu i zdalnych w Polsce. Ustal kolejność wyszukiwania według aktualnej listy stanowisk z prywatnego Dysku. Preferuj pełny etat, umowę o pracę i wdrożenie. Sprawdzaj identyfikator i URL ogłoszenia, a między portalami także pracodawcę, stanowisko, lokalizację i podobieństwo treści. Dopisz nowe rekordy do „Znalezione oferty” i zachowaj istniejące ID. Używaj oryginalnych faktów z CV i kieruj gotowe aplikacje do zatwierdzenia.

## Aplikowanie

1. Zweryfikuj, czy oferta nadal jest aktywna i czy zatwierdzenie obejmuje tę ofertę i wersję CV. Sprawdź historię aplikacji.
2. Przed otwarciem formularza pobierz rezerwację we wspólnym mechanizmie. Musi on w jednej sekcji blokowanej sprawdzić stan po trwałym ID oferty i zapisać w arkuszu agenta, czas oraz identyfikator rezerwacji. Ponowny odczyt po zwykłej ręcznej edycji komórki nie zastępuje tej operacji. Jeśli mechanizm jest niedostępny, zatrzymaj wysyłkę.
3. Wypełnij formularz w narzędziu obsługi przeglądarki i załącz zatwierdzone CV. Gdy brakuje odpowiedzi, poproś kandydatkę o informację. Przed kliknięciem wyślij odnotuj rozpoczęcie wysyłki w mechanizmie rezerwacji.
4. Po potwierdzeniu portalu zapisz status „Wysłano”, dokładną wersję CV i potwierdzenie w prywatnym rejestrze. Gdy wynik jest nieznany, użyj statusu „Do weryfikacji” i sprawdź historię portalu lub pocztę przed ponowieniem. Rezerwacja po rozpoczęciu wysyłki nie może automatycznie zwolnić oferty do kolejnej próby.

Mechanizm rezerwacji i prywatna konfiguracja wymagają wdrożenia przed włączeniem wysyłek z obu agentów.

## Instalacja rezerwacji

W jednym projekcie Apps Script wklej `apps-script/Reservations.gs`, ustaw właściwość skryptu `SPREADSHEET_ID` i dodaj nagłówek `Rezerwacja wysyłki` w pustej kolumnie zakładki „Znalezione oferty”. Udostępnij obu agentom tę samą funkcję `updateReservation` przez uwierzytelnione wywołania Apps Script API. Użyj wdrożenia API executable i wspólnego standardowego projektu Google Cloud dla skryptu oraz klienta OAuth. Ogranicz dostęp do upoważnionego konta.

Wywołania przyjmują `{offerId, agent, token, action}`. Użyj `codex` lub `claude` i nowego lokalnie wygenerowanego UUID dla każdej próby. Zachowaj token do rozliczenia tej próby. Kolejność to `reserve`, `start` bezpośrednio przed wysyłką, następnie `sent` po potwierdzeniu lub `review` przy niepewnym wyniku. Kliknij wyślij wyłącznie po jednoznacznej odpowiedzi `{ok:true,state:"sending"}` z operacji `start`. Jeśli odpowiedź zginie lub wywołanie zwróci już stan `sending`, wstrzymaj próbę i sprawdź historię. Użyj `release` tylko przed `start`. Rezerwacja przed rozpoczęciem wygasa po 15 minutach. Stan `sending`, `review` lub `sent` blokuje następne rezerwacje bezterminowo. Rozlicz wynik osobno w rejestrze „Aplikacje”. Żaden agent ani Dot nie powinien edytować kolumny rezerwacji bezpośrednio.

## Pierwsze połączenie OAuth w Claude

1. Otwórz repozytorium w Claude i przeczytaj tę instrukcję. Użyj tego samego konta Google kandydatki, klienta OAuth i wdrożenia Apps Script co Codex. Ustaw własny identyfikator agenta na `claude`. Aktywna sesja Gmaila nie zapewnia dostępu do Apps Script API.
2. Odczytaj z prywatnej konfiguracji ścieżkę do pliku JSON klienta OAuth, adres wdrożenia zakończony `:run` i adres konta kandydatki. Pozostaw JSON klienta, tokeny i adres prywatnego arkusza poza repozytorium i logami.
3. Na tym samym Macu uruchom lokalne logowanie OAuth z przekierowaniem `http://localhost:8765/oauth2callback`, zarejestrowanym w używanym kliencie. Użyj zakresów wymaganych przez projekt Apps Script. Przy obecnym kodzie potrzebny jest `https://www.googleapis.com/auth/spreadsheets`. Właściciel sesji wybiera w Google konto kandydatki i zatwierdza dostęp. Jeśli klient jest w trybie Testing, konto musi być na liście testerów.
4. Przed wysyłką wykonaj uwierzytelniony `POST` pod prywatny adres `:run` z treścią `{"function":"sprawdzOficjalnyArkusz"}`. Oczekiwany wynik to `done: true` i odpowiedź bez pola `error`. `result: null` jest oczekiwane, bo test zapisuje potwierdzenie w dzienniku Apps Script.
5. Przed uruchomieniem obu agentów przetestuj równoczesny `reserve` na uzgodnionym rekordzie testowym. Każdy agent używa własnego identyfikatora i UUID. Oczekuj dokładnie jednego `ok: true`; zwycięzca wykonuje `release` tym samym tokenem. Test kończy się bez wysłania CV.
