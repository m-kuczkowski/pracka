# Wspólny proces rekrutacji

## Ściąga dla agenta

Wszystkie polecenia mają postać `npm run review -- …` i zwracają JSON. Agent jest rozpoznawany po `REVIEW_AGENT` z `.env`. Szczegóły kroków opisują sekcje „Aplikowanie” i „Przegląd CV”.

| Krok                                 | Polecenie                                                                                                    | Oczekiwana odpowiedź → dalej                                               |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1. Zajęcie oferty                    | `reserve <ID>`                                                                                               | `"ok": true` → analizuj. `taken:<agent>` lub `rejected` → następna oferta  |
| 2. Oferta nieaktualna lub rezygnacja | `release <ID>`                                                                                               | `"ok": true`                                                               |
| 3. CV gotowe                         | `add <ID> --cv <plik.pdf> --company "…" --title "…" --url "https://…" --summary "…" --change "…" --risk "…"` | `"ok": true, "version": n` → status „Oczekuje na zatwierdzenie”            |
| 4. Czekanie na kandydatkę            | `wait --offer <ID>` (domyślnie 1,5 min)                                                                      | lista decyzji; pusta = jeszcze brak, zajmij się inną ofertą i wróć później |
| 5. Decyzja w arkuszu                 | ustaw `sheetStatus`, potem `ack <ID>`                                                                        | `"ok": true`                                                               |
| 6a. „Zatwierdzona”                   | `start <ID>` tuż przed „Wyślij”                                                                              | tylko `"state": "sending"` pozwala wysłać                                  |
| 6b. „Do poprawy”                     | popraw według `comment`, znowu krok 3                                                                        | nowa wersja                                                                |
| 6c. „Oferta odrzucona”               | `release <ID>`                                                                                               | koniec                                                                     |
| 7. Po wysyłce                        | `sent <ID>` albo przy niepewności `unclear <ID>`                                                             | `"ok": true`                                                               |

`--change` opisuje jedną zmianę względem oryginalnego CV (maks. 10, np. `--change "Przeniesiono doświadczenie w logistyce na początek"`). Kandydatka widzi te punkty nad podglądem CV. `--risk` to brak lub ryzyko względem ogłoszenia. Oba parametry można powtarzać. Wartości ze spacjami podawaj w cudzysłowie.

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
4. Przekaż CV do przeglądu (`add`, sekcja „Przegląd CV”) i ustaw „Oczekuje na zatwierdzenie”. W czasie oczekiwania możesz zarezerwować i przygotować kolejne oferty. Od tej chwili rezerwacja jest trwała do decyzji. W razie rezygnacji przed wysyłką ustaw właściwy status i wykonaj `release`.
5. Po akceptacji kandydatki i aktualizacji arkusza wypełnij formularz i załącz dokładnie zatwierdzony plik. Brakujące odpowiedzi potwierdź z kandydatką. Bezpośrednio przed kliknięciem „Wyślij” wykonaj `start <ID>`; wysyłaj wyłącznie po `{"ok": true, "state": "sending"}`. `start` odmawia (`not-approved`, `sheet-not-updated`), jeśli ta wersja CV nie została zaakceptowana albo decyzja nie trafiła do arkusza. Po potwierdzeniu portalu wykonaj `sent <ID>` i zapisz wersję CV oraz dowód wysyłki w prywatnym rejestrze. Przy niejasnym wyniku lub braku odpowiedzi `start` wykonaj `unclear <ID>` i sprawdź historię portalu lub pocztę przed ponowieniem. Po rozpoczęciu wysyłki `release` nie działa — oferta pozostaje zablokowana.

## Przegląd CV

Kandydatka zatwierdza każde dopasowane CV na stronie `http://127.0.0.1:4319`. Strona działa jako usługa macOS (`npm run review -- install`), więc jest dostępna stale, także po zakończeniu sesji agenta. Bez usługi uruchom ją przez `npm run review`. Oba komputery pokazują te same CV od obu agentów. Nowe CV wywołuje powiadomienie macOS z dźwiękiem. Strona działa tylko lokalnie, bez logowania i bez dostępu do arkusza; arkusz aktualizuje agent.

1. Dodaj CV: `npm run review -- add <ID> --cv <plik.pdf> --company "…" --title "…" [--location "…"] [--url "https://…"] [--summary "dlaczego pasuje"] [--change "…"]… [--risk "…"]…`. Plik CV (PDF z podglądem albo DOCX, do 3 MB) trzymaj poza repozytorium, np. w `.data/`. `add` wymaga aktywnej rezerwacji tej oferty. Zawsze podaj 3–5 punktów `--change`, aby kandydatka wiedziała, co sprawdzić.
2. Strona pokazuje kolejkę od najstarszego CV. Kandydatka wybiera „Akceptuj”, „Popraw…” (opis jest wymagany; dostępne są gotowe uwagi do kliknięcia) albo „Nie wysyłaj” (powód opcjonalny). Skróty `A`, `P` i `N` działają na pierwsze CV w kolejce. Agent nie musi otwierać przeglądarki; jeśli usługa nie jest zainstalowana, uruchom `npm run review` w tle.
3. Czekaj na decyzję: `npm run review -- wait --offer <ID>`. Bez `--offer` polecenie zwraca pierwsze decyzje dla dowolnej Twojej oferty. Domyślnie czeka 1,5 minuty, bo narzędzia agentów zwykle przerywają polecenia po ok. 2 minutach. Jeśli Twoje narzędzie pozwala na dłuższe polecenia, użyj np. `--timeout 9`. Pusta lista oznacza brak decyzji: zajmij się innymi ofertami albo wywołaj `wait` ponownie. Każdy wpis zawiera `sheetStatus` do ustawienia w kolumnie Status:
   - `Zatwierdzona` — po `ack` przejdź do kroku 5 „Aplikowanie”.
   - `Do poprawy` — popraw CV według `comment`, wyłącznie na podstawie faktów z oryginalnego CV. Rezerwacja pozostaje Twoja. Po `ack` dodaj nową wersję tym samym ID (`add`) i ustaw ponownie „Oczekuje na zatwierdzenie”.
   - `Oferta odrzucona` — ustaw ten status, wpisz powód z `comment` (jeśli podany), wykonaj `ack` i `release`. Oferty nie można już zarezerwować.
4. `npm run review -- ack <ID>` wykonuj dopiero po udanej aktualizacji arkusza. Do tego czasu strona pokazuje decyzję jako „czeka na agenta”, a `wait` i `pending` zwracają ją ponownie.

Każda oferta należy do agenta, który ją zarezerwował. Nowa wersja CV jest możliwa tylko po „Popraw…” i potwierdzeniu odbioru uwag.

## Konfiguracja komputera (wykonuje agent)

Wykonaj te kroki przy pierwszej pracy na danym komputerze albo gdy dowolne polecenie `npm run review` zgłosi brak konfiguracji. Nie proś użytkownika o uruchamianie poleceń; poproś go wyłącznie o wpisanie kluczy do pliku `.env`.

1. `git pull` i `npm ci` w katalogu repozytorium.
2. `npm run review -- init --agent <codex|claude>`, podając własny identyfikator. Polecenie:
   - tworzy `.env` z `.env.example`, jeśli go brak, i zapisuje `REVIEW_AGENT`;
   - zatrzymuje się z komunikatem `STOP`, gdy brakuje `SUPABASE_URL` lub `SUPABASE_SERVICE_ROLE_KEY`. Wtedy poproś użytkownika, aby wpisał je do `.env` w katalogu repozytorium (te same wartości co na drugim komputerze; komunikat podaje, gdzie je znaleźć w Supabase). **Nigdy nie proś o wklejenie klucza do czatu i nie wyświetlaj zawartości `.env`.** Po potwierdzeniu użytkownika uruchom `init` ponownie;
   - ustala `WORKSPACE_ID` automatycznie: na pierwszym komputerze tworzy nowy, na drugim pobiera istniejący z Supabase;
   - sprawdza tabele i prywatny bucket, wykonuje `selftest` i na macOS instaluje usługę strony przeglądu pod `http://127.0.0.1:4319` (uruchamia się z systemem i powiadamia o nowym CV). `--no-service` pomija usługę.
3. Oczekiwany koniec: linia `Gotowe.`. Przy błędzie:
   - `Brak tabel` — zastosuj migracje z `supabase/migrations` (`npx supabase db push` po `npx supabase link`) albo poproś użytkownika o wklejenie ich w SQL Editor (`cat supabase/migrations/*.sql | pbcopy`);
   - błąd certyfikatu lub połączenia za proxy firmowym — dopisz do `.env` `NODE_EXTRA_CA_CERTS=<pakiet PEM z certyfikatem głównym proxy>`, a na macOS wyeksportuj certyfikat z pęku kluczy, jeśli go brak w pakiecie;
   - `launchctl` — patrz uwagi dla Codex poniżej.
4. Opcjonalny test z drugim agentem: obaj jednocześnie wykonujecie `npm run review -- reserve TEST-1`; dokładnie jeden dostaje `"ok": true` i wykonuje `release TEST-1`.

Po zmianie `.env` lub ustawień proxy wykonaj ponownie `npm run review -- install`. `uninstall` usuwa usługę.

### Codex i Claude Code

- **Claude Code** czyta `CLAUDE.md` i tę instrukcję. Plik `.claude/settings.json` pozwala uruchamiać `npm run review …` bez pytania o każde polecenie.
- **Codex** czyta `AGENTS.md`. Domyślny sandbox Codex (`workspace-write`) blokuje sieć, a `npm run review` łączy się z Supabase. Uruchamiaj Codex z dostępem do sieci: `codex -c sandbox_workspace_write.network_access=true` albo na stałe w `~/.codex/config.toml`:

  ```toml
  [sandbox_workspace_write]
  network_access = true
  ```

- `init` i `install` zapisują usługę w `~/Library/LaunchAgents` (poza repozytorium) i wywołują `launchctl`. W Codex poproś o zgodę na wykonanie tego polecenia poza sandboxem (eskalacja uprawnień). Claude Code wykona je po zwykłym potwierdzeniu.
