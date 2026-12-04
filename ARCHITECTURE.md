# Architektura

## Przepływ

```mermaid
flowchart LR
  UI[Polski panel] --> A[Kontrola sesji i allowlisty maks. dwóch UUID]
  A --> R[Repozytorium z workspace scope i RLS]
  Cron[Autoryzowany cron / scheduler] --> Q[Trwałe zadania PostgreSQL]
  Q --> ATS[Publiczne tablice ATS]
  Q --> Brave[Brave + dozwolone strony JSON-LD]
  ATS --> Norm[Normalizacja i deduplikacja]
  Brave --> Norm
  Norm --> Filter[Twarde reguły]
  Filter --> Public[Publiczny projekt mini / niezależny review]
  Public --> Rank[Ranking / dojazd / historia]
  Rank --> Reports[Zapis raportu]
  Rank --> Private[Prywatny projekt CV]
  Private --> Review[Szkic i przegląd człowieka]
  Review --> Export[DOCX i PDF po zatwierdzeniu]
```

## Granice

`src/lib/domain.ts`: Zod i jawne typy agregatów. `discovery/`: normalizacja, ekstrakcja reguł, adaptery, bezpieczny HTTP, dojazd. `ai/`: dwie klasy prywatności, model routing, Structured Outputs, rezerwacje i rozliczenia. `cv/`: tekstowy import, walidacja faktów, wersje i eksport. `server/`: sesje, repozytoria, pipeline i magazyn. `app/api/`: walidowane punkty dostępu; widoki nie zawierają kluczy ani danych konfiguracyjnych dostawców.

Operacje użytkowników zawsze sprawdzają `getUser`, allowlistę jednego lub dwóch UUID i zatwierdzone członkostwo. Odczyty używają klienta sesji z RLS. Uprzywilejowane operacje worker/budżet/import są dostępne dopiero po autoryzacji i zawsze otrzymują workspace z sesji lub konfiguracji serwera. UUID workspace nie pochodzi z treści żądania.

## Dane

Relacyjne kolumny `id`, `workspace_id`, daty oraz JSONB `data` mieszczą walidowane agregaty domenowe. RLS, klucze obce ze wspólnym workspace, unikalne źródła/URL, rejestr budżetów, pojedynczy aktywny run oraz indeksy są w SQL. Binarne CV są wyłącznie w prywatnym Storage.

Świadomie połączono część tabel ze specyfikacji: pracodawcy i zdrowie źródła w `job_sources`, doświadczenie/umiejętności/proweniencja w `candidate_facts`, master/szablon/wersja/dopasowanie/zmiany/metadata pliku w `cv_versions`, składowe ostatecznej oceny w `jobs`, osobne niezależne oceny w `job_evaluation_passes`. Nie utrzymujemy kilku niespójnych kopii tego samego profilu. `raw_job_observations`, `job_revisions`, `job_feedback` i `audit_events` przechowują historię bez treści prywatnych w audycie.

Worker czyta tylko potrzebne wiersze: `Repository.find` filtruje pola JSONB lub kolumny generowane `job_id`/`run_id` po stronie SQL, a indeksy obejmują te filtry. Deduplikacja pobiera wyłącznie kandydatów po `sourceJobId`, URL i `contentHash`. Pełne odczyty są stronicowane po 1000 wierszy, zgodnie z limitem `max_rows` Supabase. Panel otrzymuje aktywne zadania, błędy z 7 dni i zużycie z bieżącego miesiąca.

## Kolejka

Run jest idempotentny według klucza. Unikalny indeks zapobiega dwóm aktywnym runom. Deterministyczne identyfikatory etapów umożliwiają ponowienie inicjalizacji. Źródła → strony tablic ATS → pojedyncze oferty → opcjonalne CV → raport. Leasing zadań: 3 minuty, `FOR UPDATE SKIP LOCKED`, token dzierżawy, maks. 3 próby. Worker przejmuje osierocone zadania, a wyczerpane oznacza FAILED. Błędy jednego źródła nie kasują poprzednich wyników. Raport czeka na zakończenie pozostałych zadań; run z błędami jest PARTIAL.

Zwykłe endpointy wykonują ograniczoną partię dwóch zadań (maxDuration 300 s wymaga odpowiedniego limitu planu). Bardzo duże odpowiedzi Greenhouse/Ashby nadal mieszczą całą tablicę w pojedynczym odczycie zgodnie z API; limit odpowiedzi wynosi 8 MB. Każde zadanie przetwarza maks. 100 wierszy i zapisuje logiczny cursor; kolejne strony ponownie odczytują feed. Lever/SmartRecruiters mają strony API po 100 i limit 10 000, a SmartRecruiters pobiera pełną treść osobno w zadaniu oferty. Strony JSON-LD z Brave mają osobne zadania PAGE, maks. jedną stronę na zadanie. Limiter źródła pozwala na 10 zadań/min na provider/board; limit odkłada pracę bez zużywania próby. Duże tablice mogą wymagać wielu przebiegów workera; limit odpowiedzi nie jest pełnym rozwiązaniem dla dowolnie dużych feedów.

Idempotencja lokalnych plików DEMO jest zabezpieczona blokadą katalogu i atomowym rename; nie jest to magazyn produkcyjny. Wstawienie istniejącego taska nie zmienia jego lease/statusu. SQL atomowo zwiększa liczniki runu. Dodatkowe lease operacji chronią ocenę oferty i generowanie CV przed równoległą pracą.

## Ranking i dokumenty

Reguły ważą język 30%, doświadczenie/wykształcenie 25%, fizyczność 20%, dojazd 15%, etat 10%. Twarda blokada ma pierwszeństwo przed AI; brak zweryfikowanego linku lub wymaganych narzędzi blokuje mocną rekomendację. Potwierdzone lokalne fakty o narzędziach mogą usunąć ryzyko, bez wysyłania historii do projektu publicznego. Niepewność zmniejsza confidence.

Dopasowanie CV wybiera i porządkuje dokładnie potwierdzone fakty. Nie przyjmujemy swobodnych parafraz jako dowodu prawdziwości. Bullet musi dosłownie odpowiadać wskazanym faktom; podsumowanie wymaga źródła lub pozostaje niezmienione. To celowo ogranicza stylizację, ale pozwala deterministycznie zablokować dodanie nieudokumentowanych osiągnięć. Oryginalny układ arbitralnych PDF nie jest reprodukowany.

## Zewnętrzne ustawienia

Udostępnianie danych OpenAI, enrollment i incentive tier są ręcznie potwierdzane. Model dostępny w katalogu dokumentacji nie oznacza dostępnego w danym projekcie: przed użyciem sprawdzamy `/models/{id}` i odrzucamy nieobsługiwane/niepoprawne Structured Outputs. Brak paid fallback.
