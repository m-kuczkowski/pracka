# Bezpieczeństwo JobPilot

## Granice dostępu

W produkcji każdy widok i endpoint danych wywołuje `requireMember()`: serwerowe `getUser()`, allowlista jednego lub dwóch UUID, właściwy workspace i zatwierdzone członkostwo. Rola admin kontroluje konfigurację źródeł, budżety, worker i usuwanie całego profilu. Kandydatka może weryfikować fakty, CV i aplikacje. Publiczna rejestracja Supabase pozostaje aktywna zgodnie z decyzją właściciela; aplikacja nie ma formularza rejestracji. Samo konto Auth nie daje dostępu do JobPilot: wymagany jest zatwierdzony UUID i członkostwo. Przyjęcie użytkowników do workspace jest operacją administratora Supabase, bez samodzielnego zapisu przez użytkownika. Trigger bazy ogranicza liczbę zatwierdzonych członków do dwóch.

Wszystkie agregaty prywatne mają `workspace_id`, RLS i indeks właściciela. Relacje job/CV/run mają złożone FK zawierające workspace. Odczyty użytkowników używają klienta sesji z RLS. Operacje workerów, budżetów i zatwierdzone mutacje systemowe używają klienta service-role **dopiero po autoryzacji** i zawsze w zakresie bieżącego workspace. Service-role omija RLS: jego poufność i kontrola kodu są krytyczne. Nie umieszczaj go w przeglądarce, logach, repo ani niezaufanym preview.

## Sesje, żądania, pliki

- Cookies sesji: HttpOnly, SameSite=Lax, Secure w produkcji; refresh przez Next proxy. Logout i reset hasła mają rzeczywiste route handlers. Dostarczanie maili zaproszenia/recovery wymaga skonfigurowanego Supabase SMTP.
- Mutacje wymagają Origin zgodnego z serwerowym APP_BASE_URL. Body jest czytane strumieniowo z limitem; Zod odrzuca nieznane pola. Przy reverse proxy nie zmieniaj tego adresu na wartość z nagłówka użytkownika.
- Logowanie: 8 prób/min; akcje: 30/min/osobę, trwały licznik w PostgreSQL. DEMO ma limiter procesu lokalnego. To nie zastępuje limiterów Supabase Auth i ochrony hostingu.
- Bucket `private-cvs` jest niepubliczny. Limit 3 MB, DOCX/PDF, kontrola sygnatury i aktywnej zawartości. Brak OCR; tekstowy PDF maks. 30 stron. DOCX: zakaz makr, osadzonych obiektów, zewnętrznych relacji; limit rozpakowania 20 MB. Jest to walidacja formatów, nie pełny skaner antywirusowy.
- Oryginały nie są nadpisywane; zatwierdzona treść CV jest niezmienna w SQL. Edycja tworzy nową wersję. Eksport szkicu przed akceptacją jest blokowany. Ponowne cofnięcie weryfikacji faktu blokuje eksport, który używa tego faktu.
- Download proxy wymaga sesji przy każdym odczycie. Supabase signed URL używany wewnętrznie ma 60 s i nie jest udostępniany w UI. Nie ma publicznych linków CV. Cache-Control: private, no-store.

## Zewnętrzna treść

Fetch wymaga HTTPS, zatwierdzonej domeny i portu 443. Blokowane są IP literalne, loopback, zakresy prywatne/link-local oraz odpowiedzi DNS zawierające adresy niepubliczne. DNS jest przypinany do zweryfikowanego adresu dla połączenia. Przekierowania przechodzą tę samą kontrolę; limit 3, timeout 12 s, ograniczona odpowiedź. Nagłówki autoryzacji nie są przekazywane na przekierowanie. Nie ma endpointu wykonującego dowolny URL od użytkownika.

Oferta i dokument są traktowane jako niezaufane dane. React renderuje tekst bez `dangerouslySetInnerHTML`. AI ma oddzielne instrukcje i Structured Outputs; cytowane dowody muszą istnieć w ofercie, fakty CV muszą dokładnie odpowiadać zweryfikowanym źródłom. Prompt injection nie jest matematycznie wyeliminowany; kontrola po wyniku ogranicza jego skutki. Model nie ma narzędzi do wysyłania aplikacji ani dostępu do innych sekretów.

Budżety rezerwują koszt atomowo przed żądaniem. SDK nie ponawia automatycznie wywołań. Niepewny błąd zachowuje rezerwację. Kolejka używa lease tokenów, limitu prób i idempotentnych ID; dodatkowy lease zapobiega równoczesnemu dopasowaniu CV. Awaria po zużyciu API, ale przed zapisem wyniku nadal może wymagać ręcznej kontroli i ponownego płatnego wywołania.

## Hosting i utrzymanie

Nagłówki: CSP (inline dla Next), X-Frame-Options DENY, nosniff, no-referrer, HSTS i noindex. CSP nie jest jeszcze oparta na nonce. Noindex nie zabezpiecza dostępu. Włącz Deployment Protection tam, gdzie plan pozwala. DEMO wymaga jawnej flagi, localhost i braku środowiska Vercel; nie służy do publicznego hostowania.

Audit log zawiera aktora, typ operacji, ID encji i czas — bez CV, promptów, tekstu faktów i notatek. Kontroluj retencję logów hostingu/dostawców, rotuj klucze, wykonuj backup bazy i Storage, przetestuj odzyskiwanie. Nie uruchamiaj dwóch niezależnych baz dla tej samej organizacji OpenAI bez wspólnego budżetu.

## Dowody i odbiór

Testy PostgreSQL/PGlite obejmują anonimowy i niezaproszony odczyt, dwie osoby, role, cross-workspace FK, prywatny bucket, brak UPDATE oryginałów, niezmienność zatwierdzonego CV, atomowe budżety i lease. Playwright sprawdza lokalne endpointy, CSRF, cron, akceptację i pobranie dokumentów. Unit tests sprawdzają SSRF, formaty plików, prywatność AI i fakty.

Hosted Supabase: 25 tabel z RLS, prywatny bucket 3 MB, brak anonimowego dostępu i niedostępne anonimowo RPC potwierdzone. Funkcje SECURITY DEFINER przeniesiono do prywatnego schematu. Vercel Deployment Protection jest aktywne. **UNVERIFIED:** pełna sesja użytkownika/JWT refresh, signed URL expiry, SMTP, pełny pentest. Ochrona przed wyciekłymi hasłami Supabase jest wyłączona; nie zmieniono planu konta. PGlite ma emulowane schematy Auth/Storage. Produkcyjny odbiór opisuje [DEPLOYMENT.md](DEPLOYMENT.md).
