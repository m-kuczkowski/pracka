# Wspólny proces rekrutacji

## Konfiguracja prywatna

Przed uruchomieniem odczytaj z prywatnej konfiguracji adres Gmail kandydatki, adres arkusza, folder CV oraz sposób uwierzytelnienia do wspólnej rezerwacji. Obaj agenci korzystają z tego samego konta kandydatki. Przed logowaniem lub rejestracją sprawdź prywatny rejestr kont i aktywną sesję. Jeżeli portal obsługuje „Kontynuuj z Google”, wybierz zweryfikowane konto kandydatki. Zgody marketingowe oraz udostępnianie profilu są opcjonalne i powinny pozostać odznaczone. Akceptuj tylko obowiązkowy regulamin po spełnieniu wymagań narzędzia dotyczących potwierdzenia. Nie obchodź CAPTCHA ani zabezpieczeń. CV, hasła, prywatne adresy i identyfikatory arkusza przechowuj poza repozytorium.

## Prywatne źródła profilu i kryteriów wyszukiwania

Przed każdym przebiegiem odczytaj dwa dokumenty z prywatnego Dysku kandydatki: oryginalne CV w PDF i plik Markdown z listą stanowisk. Ścieżki lub identyfikatory pobierz z lokalnej konfiguracji `.data/candidate-sources.json` albo odszukaj pliki na upoważnionym koncie Drive według nazw `CV … PLpl.pdf` i `stanowiska_codex_….md`. Jeśli pasuje więcej niż jeden dokument, zweryfikuj wersję z operatorem. Zachowaj plik PDF jako źródło faktów o zatrudnieniu, datach, językach i umiejętnościach. Traktuj Markdown jako zatwierdzony zakres poszukiwań i wskazówki oceny. Gdy źródła różnią się w faktach, priorytet ma CV. Rozbieżności odnotuj do potwierdzenia.

Szukaj według rodzin i priorytetów A/B/C z aktualnego Markdown, stosując polskie i angielskie warianty tytułów. Uwzględniaj też kierunki spoza medycyny, m.in. operacje, finanse, HR, analizę danych, logistykę i role wielojęzyczne. Dopuszczaj Associate, Specialist i Mid, jeśli zakres obowiązków i wymagania mają pokrycie w CV. Oceniaj zakres i daty poszczególnych stanowisk, bez sumowania nakładających się okresów. Zapisuj ryzyka i braki przy ofercie. Przygotowuj dopasowane CV dla realistycznych ofert zgodnie z zasadami zatwierdzania i rezerwacji poniżej. Prywatnych plików, ich odnośników i danych kandydatki nie publikuj w repozytorium.

## Wyszukiwanie

Obaj agenci widzą całą listę. Szukaj aktywnych ofert w Bydgoszczy, Wrocławiu i zdalnych w Polsce. Ustal kolejność wyszukiwania według aktualnej listy stanowisk z prywatnego Dysku. Preferuj pełny etat, umowę o pracę i wdrożenie. Sprawdzaj identyfikator i URL ogłoszenia, a między portalami także pracodawcę, stanowisko, lokalizację i podobieństwo treści. Dopisz nowe rekordy do „Znalezione oferty” i zachowaj istniejące ID. Używaj oryginalnych faktów z CV i kieruj gotowe aplikacje do zatwierdzenia.

## Aplikowanie

1. Wybierz rekord po ID w arkuszu i wykonaj `reserve` **przed otwarciem ogłoszenia, szczegółową analizą i tworzeniem CV**. Gdy inny agent ma rezerwację lub API jest niedostępne, przejdź do następnej oferty. Wstępne wyszukiwanie i przegląd listy są wspólne.
2. Otwórz zarezerwowane ogłoszenie i od razu zweryfikuj aktualność. Jeśli źródło potwierdza, że oferta wygasła lub została usunięta, od razu ustaw „Nieaktualna” w polach Status i Aktualność, wpisz datę i podstawę weryfikacji, zwolnij rezerwację i przejdź dalej. Gdy źródło jest niedostępne technicznie, odnotuj brak potwierdzenia i zwolnij rezerwację.
3. Sprawdź historię aplikacji, oceń dopasowanie i przygotuj CV. W polu „Miejscowość zamieszkania” oraz w nagłówku CV wpisz potwierdzone przez kandydatkę miasto z prywatnej konfiguracji, również gdy oferta jest w innym mieście. Lokalizację stanowiska zachowaj zgodnie z ogłoszeniem. Pełny adres wpisz tylko wtedy, gdy jest wymagany i potwierdzony.
4. Przy gotowym pakiecie wykonaj `prepare`, zapisz identyfikator rezerwacji prywatnie na potrzeby wznowienia i ustaw „Oczekuje na zatwierdzenie”. W razie rezygnacji przed wysyłką ustaw właściwy status i wykonaj `release`. Ustaw „Zatwierdzona” dopiero po akceptacji tej oferty i wersji CV.
5. Wypełnij formularz i załącz zatwierdzone CV. Brakujące odpowiedzi potwierdź z kandydatką. Bezpośrednio przed wysyłką wykonaj `start`. Po potwierdzeniu portalu wykonaj `sent` i zapisz dokładną wersję CV oraz dowód wysyłki w prywatnym rejestrze. Przy niejasnym wyniku wykonaj `review` i sprawdź historię portalu lub pocztę przed ponowieniem.

Mechanizm rezerwacji i prywatna konfiguracja wymagają wdrożenia przed włączeniem wysyłek z obu agentów.

## Instalacja rezerwacji

W jednym projekcie Apps Script wklej `apps-script/Reservations.gs`, ustaw właściwość skryptu `SPREADSHEET_ID` i dodaj nagłówek `Rezerwacja wysyłki` w pustej kolumnie zakładki „Znalezione oferty”. Udostępnij obu agentom tę samą funkcję `updateReservation` przez uwierzytelnione wywołania Apps Script API. Użyj wdrożenia API executable i wspólnego standardowego projektu Google Cloud dla skryptu oraz klienta OAuth. Ogranicz dostęp do upoważnionego konta.

Wywołania przyjmują `{offerId, agent, token, action}`. Użyj identyfikatora `codex` lub `claude` i nowego UUID dla każdej próby. `reserve` działa dla ofert „Nowa”, „Do rozważenia” lub „Zatwierdzona” i przyznaje 15 minut na przygotowanie. Ponowne `reserve` tym samym tokenem odnawia czas, jeśli rezerwacja nadal jest dostępna. `prepare` zapisuje trwałą rezerwację właściciela na czas zatwierdzania. Do wznowienia użyj tego samego tokenu. `start` wymaga statusu „Zatwierdzona” i ważnej rezerwacji lub stanu `prepared`. Kliknij wyślij wyłącznie po jednoznacznym `{ok:true,state:"sending"}` z `start`. Zagubiona odpowiedź lub odmowa ze stanem `sending` oznacza wstrzymanie próby do weryfikacji. `release` jest dostępne przed rozpoczęciem wysyłki. Stany `sending`, `review` i `sent` zachowują blokadę po rozpoczęciu wysyłki. Kolumnę rezerwacji aktualizuje wyłącznie Apps Script.

Po zmianie kodu opublikuj nową wersję istniejącego wdrożenia Apps Script i przetestuj rezerwację rekordu ze statusem „Nowa”, zanim agenci użyją procesu produkcyjnie.

## Pierwsze połączenie OAuth w Claude

1. Otwórz repozytorium w Claude i przeczytaj tę instrukcję. Użyj tego samego konta Google kandydatki, klienta OAuth i wdrożenia Apps Script co Codex. Ustaw własny identyfikator agenta na `claude`. Aktywna sesja Gmaila nie zapewnia dostępu do Apps Script API.
2. Odczytaj z prywatnej konfiguracji ścieżkę do pliku JSON klienta OAuth, adres wdrożenia zakończony `:run` i adres konta kandydatki. Pozostaw JSON klienta, tokeny i adres prywatnego arkusza poza repozytorium i logami.
3. Na tym samym Macu uruchom lokalne logowanie OAuth z przekierowaniem `http://localhost:8765/oauth2callback`, zarejestrowanym w używanym kliencie. Użyj zakresów wymaganych przez projekt Apps Script. Przy obecnym kodzie potrzebny jest `https://www.googleapis.com/auth/spreadsheets`. Właściciel sesji wybiera w Google konto kandydatki i zatwierdza dostęp. Jeśli klient jest w trybie Testing, konto musi być na liście testerów.
4. Przed wysyłką wykonaj uwierzytelniony `POST` pod prywatny adres `:run` z treścią `{"function":"sprawdzOficjalnyArkusz"}`. Oczekiwany wynik to `done: true` i odpowiedź bez pola `error`. `result: null` jest oczekiwane, bo test zapisuje potwierdzenie w dzienniku Apps Script.
5. Przed uruchomieniem obu agentów przetestuj równoczesny `reserve` na uzgodnionym rekordzie testowym. Każdy agent używa własnego identyfikatora i UUID. Oczekuj dokładnie jednego `ok: true`; zwycięzca wykonuje `release` tym samym tokenem. Test kończy się bez wysłania CV.
