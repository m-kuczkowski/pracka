# Wspólny proces rekrutacji

## Konfiguracja prywatna

Przed uruchomieniem odczytaj z prywatnej konfiguracji adres Gmail kandydatki, adres arkusza i folder CV. Wspólne rezerwacje i przegląd CV działają przez `npm run review` (sekcja „Konfiguracja komputera”). Obaj agenci korzystają z tego samego konta kandydatki. Przed logowaniem lub rejestracją sprawdź prywatny rejestr kont i aktywną sesję. Jeżeli portal obsługuje „Kontynuuj z Google”, wybierz zweryfikowane konto kandydatki. Zgody marketingowe oraz udostępnianie profilu są opcjonalne i powinny pozostać odznaczone. Akceptuj tylko obowiązkowy regulamin po spełnieniu wymagań narzędzia dotyczących potwierdzenia. Nie obchodź CAPTCHA ani zabezpieczeń. CV, hasła, prywatne adresy i identyfikatory arkusza przechowuj poza repozytorium.

## Prywatne źródła profilu i kryteriów wyszukiwania

Przed każdym przebiegiem odczytaj dwa dokumenty z prywatnego Dysku kandydatki: oryginalne CV w PDF i plik Markdown z listą stanowisk. Ścieżki lub identyfikatory pobierz z lokalnej konfiguracji `.data/candidate-sources.json` albo odszukaj pliki na upoważnionym koncie Drive według nazw `CV … PLpl.pdf` i `stanowiska_codex_….md`. Jeśli pasuje więcej niż jeden dokument, zweryfikuj wersję z operatorem. Zachowaj plik PDF jako źródło faktów o zatrudnieniu, datach, językach i umiejętnościach. Traktuj Markdown jako zatwierdzony zakres poszukiwań i wskazówki oceny. Gdy źródła różnią się w faktach, priorytet ma CV. Rozbieżności odnotuj do potwierdzenia.

Szukaj według rodzin i priorytetów A/B/C z aktualnego Markdown, stosując polskie i angielskie warianty tytułów. Uwzględniaj też kierunki spoza medycyny, m.in. operacje, finanse, HR, analizę danych, logistykę i role wielojęzyczne. Dopuszczaj Associate, Specialist i Mid, jeśli zakres obowiązków i wymagania mają pokrycie w CV. Oceniaj zakres i daty poszczególnych stanowisk, bez sumowania nakładających się okresów. Zapisuj ryzyka i braki przy ofercie. Przygotowuj dopasowane CV dla realistycznych ofert zgodnie z zasadami zatwierdzania i rezerwacji poniżej. Prywatnych plików, ich odnośników i danych kandydatki nie publikuj w repozytorium.

## Wyszukiwanie

Obaj agenci widzą całą listę. Szukaj aktywnych ofert w Bydgoszczy, Wrocławiu i zdalnych w Polsce. Ustal kolejność wyszukiwania według aktualnej listy stanowisk z prywatnego Dysku. Preferuj pełny etat, umowę o pracę i wdrożenie. Sprawdzaj identyfikator i URL ogłoszenia, a między portalami także pracodawcę, stanowisko, lokalizację i podobieństwo treści. Dopisz nowe rekordy do „Znalezione oferty” i zachowaj istniejące ID. Używaj oryginalnych faktów z CV i kieruj gotowe aplikacje do zatwierdzenia.

## Aplikowanie

Polecenia `npm run review -- …` są wspólne dla obu komputerów: rezerwacje, CV i decyzje kandydatki zapisują się w Supabase. Identyfikator agenta pochodzi z `REVIEW_AGENT`. Każde polecenie zwraca JSON; odmowa ma `"ok": false` i kod wyjścia różny od zera.

1. Wybierz rekord po ID w arkuszu („Nowa”, „Do rozważenia” lub „Do poprawy”) i wykonaj `reserve <ID>` **przed otwarciem ogłoszenia, szczegółową analizą i tworzeniem CV**. Rezerwacja trwa 15 minut, a ponowne `reserve` ją odnawia. Odpowiedź `taken:<agent>` oznacza, że ofertą zajmuje się drugi agent; przejdź do następnej. Przy błędzie połączenia również przejdź dalej. Wstępne wyszukiwanie i przegląd listy są wspólne.
2. Otwórz zarezerwowane ogłoszenie i od razu zweryfikuj aktualność. Jeśli źródło potwierdza, że oferta wygasła lub została usunięta, ustaw „Nieaktualna” w polach Status i Aktualność, wpisz datę i podstawę weryfikacji, wykonaj `release <ID>` i przejdź dalej. Gdy źródło jest niedostępne technicznie, odnotuj brak potwierdzenia i wykonaj `release`.
3. Sprawdź historię aplikacji, oceń dopasowanie i przygotuj CV. W polu „Miejscowość zamieszkania” oraz w nagłówku CV wpisz potwierdzone przez kandydatkę miasto z prywatnej konfiguracji, również gdy oferta jest w innym mieście. Lokalizację stanowiska zachowaj zgodnie z ogłoszeniem. Pełny adres wpisz tylko wtedy, gdy jest wymagany i potwierdzony.
4. Przekaż CV do przeglądu (`add`, sekcja „Przegląd CV”) i ustaw „Oczekuje na zatwierdzenie”. Od tej chwili rezerwacja jest trwała do decyzji. W razie rezygnacji przed wysyłką ustaw właściwy status i wykonaj `release`.
5. Po akceptacji kandydatki i aktualizacji arkusza wypełnij formularz i załącz dokładnie zatwierdzony plik. Brakujące odpowiedzi potwierdź z kandydatką. Bezpośrednio przed kliknięciem „Wyślij” wykonaj `start <ID>`; wysyłaj wyłącznie po `{"ok": true, "state": "sending"}`. `start` odmawia (`not-approved`, `sheet-not-updated`), jeśli ta wersja CV nie została zaakceptowana albo decyzja nie trafiła do arkusza. Po potwierdzeniu portalu wykonaj `sent <ID>` i zapisz wersję CV oraz dowód wysyłki w prywatnym rejestrze. Przy niejasnym wyniku lub braku odpowiedzi `start` wykonaj `unclear <ID>` i sprawdź historię portalu lub pocztę przed ponowieniem. Po rozpoczęciu wysyłki `release` nie działa — oferta pozostaje zablokowana.

## Przegląd CV

Kandydatka zatwierdza każde dopasowane CV na stronie `npm run review` (adres `http://127.0.0.1:4319`). Stronę można otworzyć na dowolnym z dwóch komputerów — obie pokazują te same CV od obu agentów. Strona działa tylko lokalnie, bez logowania i bez dostępu do arkusza; arkusz aktualizuje agent.

1. Zapisz pakiet JSON poza repozytorium, np. w `.data/`:
   `{"offerId":"<ID oferty z arkusza>","agent":"codex","company":"…","title":"…","location":"…","url":"https://…","summary":"dlaczego pasuje","risks":["braki"],"cv":"/ścieżka/do/CV.pdf"}`. CV w PDF (do 3 MB) ma podgląd na stronie, a DOCX można pobrać. `add` wymaga aktywnej rezerwacji tej oferty.
2. Wykonaj `npm run review -- add <pakiet.json>`, a potem `npm run review` jako długotrwały proces w tle — uruchamia stronę i otwiera przeglądarkę; jeśli strona już działa, tylko ją otwiera. Kandydatka wybiera „Akceptuj”, „Popraw…” (opis poprawek jest wymagany) albo „Nie wysyłaj” (powód opcjonalny).
3. Sprawdzaj `npm run review -- pending`. Każdy wpis zawiera `sheetStatus` do ustawienia w kolumnie Status:
   - `Zatwierdzona` — po `ack` przejdź do kroku 5 „Aplikowanie”.
   - `Do poprawy` — popraw CV według `comment`, wyłącznie na podstawie faktów z oryginalnego CV. Rezerwacja pozostaje Twoja. Po `ack` dodaj nową wersję tym samym `offerId` (`add`) i ustaw ponownie „Oczekuje na zatwierdzenie”.
   - `Oferta odrzucona` — ustaw ten status, wpisz powód z `comment` (jeśli podany), wykonaj `ack` i `release`. Oferty nie można już zarezerwować.
4. `npm run review -- ack <ID>` wykonuj dopiero po udanej aktualizacji arkusza. Do tego czasu strona pokazuje decyzję jako „czeka na agenta”, a nieudana aktualizacja wraca przy następnym `pending`.

Każda oferta należy do agenta, który ją zarezerwował. Nowa wersja CV jest możliwa tylko po „Popraw…” i potwierdzeniu odbioru uwag.

## Konfiguracja komputera

Na każdym z dwóch komputerów w pliku `.env` w katalogu repozytorium (poza Git) ustaw te same `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` i `WORKSPACE_ID` oraz własne `REVIEW_AGENT` (`codex` albo `claude`). Klucz service_role daje pełny dostęp do projektu — trzymaj go wyłącznie w `.env` i nie wklejaj do czatu ani logów.

1. Jednorazowo zastosuj migracje z `supabase/migrations` w projekcie Supabase (`npx supabase link --project-ref <ref>` i `npx supabase db push` albo kolejno w SQL Editor).
2. Na każdym komputerze wykonaj `npm ci`, `npm run review -- setup` i `npm run review -- selftest`. `setup` sprawdza połączenie, tabele i prywatny bucket, tworzy workspace i wskazuje brakujące wartości (bez wypisywania sekretów). `selftest` przechodzi pełny obieg (rezerwacja, CV w Storage, decyzja, wysyłka) i usuwa swój rekord.
3. Przed pierwszym użyciem przetestuj rezerwację: na obu komputerach jednocześnie wykonaj `npm run review -- reserve TEST-1`. Dokładnie jeden agent powinien dostać `"ok": true`; zwycięzca wykonuje `release TEST-1`.
