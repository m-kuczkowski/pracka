# Prywatność i dane

## Dwie klasy AI

`PUBLIC_JOB_DATA` obejmuje tytuł, firmę, pełną publiczną treść, lokalizację i stałe anonimowe wymagania. Payload powstaje przez jawny wybór pól i ścisły schema. Nie zawiera profilu, imienia, adresu, historii zatrudnienia, CV, portfolio, notatek ani opinii użytkownika. Dopasowanie potwierdzonych umiejętności do wymagań odbywa się lokalnie.

`PRIVATE_CANDIDATE_DATA` obejmuje CV, fakty i ofertę połączoną z CV. Używa wyłącznie `OPENAI_PRIVATE_CV_API_KEY` i skonfigurowanego Luna. Osobny klient i brak publicznego fallbacku. Aktualnie OPENAI_KEY_MODE=isolated i dwa różne klucze. Właściciel potwierdził sharing ON projektu publicznego, sharing OFF projektu CV i wybór projektów na poziomie organizacji. Tryb shared pozostaje opcjonalny i wymaga sharing OFF całego wspólnego projektu, bez incentive. Proces blokuje się bez potwierdzenia sharing OFF i wyboru projektów na poziomie organizacji. To deklaracje administratora po kontroli panelu, a nie automatyczna weryfikacja przez API. Błędne ręczne potwierdzenie nadal stanowi ryzyko.

Obie klasy używają `store:false`. Nie oznacza to Zero Data Retention ani braku logów abuse monitoring. Przed użyciem sprawdź [OpenAI data controls](https://developers.openai.com/api/docs/guides/your-data), warunki regionów i retencji oraz umowy właściwe dla konta. Publiczny program może przechowywać udostępnione treści zgodnie z jego warunkami.

## Przepływy i dostawcy

| Dane                                               | Miejsce / odbiorca                  | Cel                                  |
| -------------------------------------------------- | ----------------------------------- | ------------------------------------ |
| Sesja, hasło, adres e-mail zaproszenia             | Supabase Auth / skonfigurowany SMTP | Logowanie i odzyskiwanie             |
| Profil, fakty, CV strukturalne, aplikacje, notatki | Prywatny PostgreSQL Supabase        | Wspólna przestrzeń maks. dwóch osób  |
| Oryginalne PDF/DOCX                                | Prywatny Supabase Storage           | Oryginał i kontrolowany download     |
| Publiczne oferty + anonimowe zasady                | Publiczny projekt OpenAI            | Ekstrakcja i niezależna ocena        |
| CV + zweryfikowane fakty + oferta                  | Prywatny projekt OpenAI             | Ekstrakcja i zachowawcze dopasowanie |
| Ogólne słowa kluczowe i miasto                     | Brave Search                        | Odkrywanie ofert i źródeł            |
| Punkt startowy i miejscowość pracy                 | transport.opendata.ch               | Szacunek trasy                       |
| Metadane HTTP i błędów serwera                     | Vercel lub wybrany host             | Obsługa aplikacji                    |

Punkt startowy jest przesyłany do planera transportu. Preferuj publiczną stację, np. Thalwil, zamiast dokładnego prywatnego adresu. Hosting, API, SMTP i backup mogą mieć odrębne lokalizacje przetwarzania. Oryginały nie są wysyłane do publicznego AI. Eksporty powstają z treści strukturalnej na żądanie.

## Weryfikacja, eksport, usuwanie

Fakty importu są propozycjami, nie prawdą. Użytkownik sprawdza cytat/źródło i potwierdza. Zmiana faktu cofa jego weryfikację. UNKNOWN pozostaje UNKNOWN; brak pozwolenia EU nie jest samodzielną podstawą odrzucenia.

W Ustawieniach można pobrać JSON profilu/faktów/CV/aplikacji/feedbacku; oryginały pobiera się osobno z biblioteki. Admin może usunąć dane CV, fakty i aplikacje po wpisaniu dokładnej frazy. Ta operacja nie usuwa kont Auth, publicznych ofert, metadanych audit/usage ani kopii u dostawców i backupów. Ich usunięcie i retencję obsługuje właściciel zgodnie z polityką właściwego dostawcy. Nie zaimplementowano automatycznego harmonogramu retencji.

Przechowuj tylko dane potrzebne do poszukiwania pracy. Nie wgrywaj szczególnych kategorii danych ani prywatnej korespondencji pracodawcy, jeśli nie są potrzebne. Audit nie zawiera treści dokumentów. Brak analityki marketingowej i automatycznej wysyłki CV do firm. Opcjonalna abstrakcja powiadomień jest domyślnie wyłączona.

## FADP / GDPR

Właściciel powinien ocenić swój zakres obowiązków, rolę administratora danych, cel i podstawę przetwarzania, przejrzystość wobec kandydatki, retencję, umowy z dostawcami, transfery zagraniczne oraz prawa dostępu/sprostowania/usunięcia. Zakres szwajcarskiego FADP i ewentualnie GDPR zależy od faktycznego sposobu użycia i osób objętych przetwarzaniem. Techniczne kontrole tej aplikacji nie potwierdzają zgodności prawnej.

Źródła do tej oceny: [szwajcarski FDPIC — ochrona danych](https://www.edoeb.admin.ch/en/data-protection), [oficjalny tekst GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng). Dokument nie stanowi automatycznego audytu ani deklaracji zgodności.

## Przegląd CV i bank odpowiedzi agentów

`npm run review` przechowuje w Supabase (tabela `agent_offers` z RLS, zapis wyłącznie kluczem service_role) dopasowane CV w prywatnym buckecie, decyzje kandydatki, bank odpowiedzi do formularzy (m.in. dane kontaktowe, dostępność, oczekiwania finansowe) oraz notatki o nawigacji po portalach. Notatki o portalach nie zawierają danych kandydatki. Strona przeglądu działa wyłącznie na `127.0.0.1`. Wpis z banku usuwa się na stronie („Bank odpowiedzi” → „Usuń”).
