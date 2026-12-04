# Testy i odbiór

Uruchomienie i komendy są w [README.md](README.md). Testy lokalne korzystają wyłącznie z fikcyjnych dokumentów i izolowanych workspace. Live probe zapisuje metadane publicznego ATS; nie wykonuje OpenAI ani Brave.

| Zestaw            | Co potwierdza                                                                                                                    | Czego nie potwierdza                                        |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Vitest domain     | Normalizacja, filtry, ocena, dedup, daty/UTC/DST, SSRF/URL                                                                       | Trafność wobec kompletnego rynku pracy                      |
| Adapters fixtures | 4 schematy ATS, szczegóły, Lever pagination, Brave query, commute                                                                | Dostęp klucza/regionu konkretnej usługi                     |
| Privacy           | Publiczny whitelist payload, osobne klienty, wymagane sharing flags, brak fallbacku, server-only                                 | Faktyczna konfiguracja panelu OpenAI                        |
| Documents         | DOCX roundtrip, tekstowy PDF/Unicode/paginacja, skany i aktywna zawartość, integrity                                             | Wierne odtworzenie layoutu dowolnego CV / skan antywirusowy |
| PostgreSQL/PGlite | Prawdziwy SQL migracji i RLS, członkostwo, role/FK, budget, leases, immutable CV                                                 | Hosted Supabase Auth/Storage, SMTP                          |
| Pipeline          | Run/task idempotency, concurrency, retries/partial success, report-before-notification safety, feedback, discovery hints         | Scheduler chmurowy i niezawodność sieci produkcyjnej        |
| Playwright        | Anonimowy/CSRF/cron deny; pełne DEMO, approval/export, tracker, manual run/report, upload/facts/version history, mobile overflow | Rzeczywiste hasło/JWT Supabase i realna odpowiedź Luna      |
| Live probe        | Greenhouse → normalizacja → zapis → dedup → link                                                                                 | Ingest w hosted Supabase / rekomendacja prywatna            |

PGlite wykonuje migrację na PostgreSQL WASM z pgcrypto. Test tworzy schematy auth/storage i role do symulacji; nie jest kopią całej platformy Supabase. Nie należy oznaczać testów hosted security jako DONE na tej podstawie.

Kontrola uruchomienia ma testy blokady powtórzonych kluczy, niepoprawnych UUID, duplikatów kont, zdalnego DEMO, sekretów w adresie oraz niepotwierdzonej prywatności. `supabase/verify-launch.sql` jest również wykonywany w testach PGlite. `launch:check -- --live` wymaga rzeczywistych zmiennych; sama dostępność modelu nie potwierdza Structured Outputs ani naliczania opłat.

Playwright można powtarzać: zatwierdzone, istniejące dopasowanie jest idempotentne. Test uploadu tworzy nowe fikcyjne wersje. Lokalny snapshot `.data/` nie jest deployowany. Wygeneruj lokalne dokumenty demonstracyjne poleceniem `npm run fixtures` przed pierwszym uruchomieniem Playwright. Testy nie wywołują maili ani zewnętrznych płatnych modeli.

Do odbioru z kluczami użyj osobnego testowego projektu i listy [DEPLOYMENT.md](DEPLOYMENT.md). Zweryfikuj dwie sesje, outsidera, RLS bezpośrednio przez API, wygasanie signed URL, faktyczny refresh/logout/recovery, dwa projekty OpenAI, schema, model access, incentive tier, Brave full-text permitted source, realny commute i pierwszy poranny COMPLETE. Hosted test sesji administratora, anonimowego API/RLS, prywatnego bucketu i pierwszego runu zakończono. SMTP, własne CV, płatne AI/Brave oraz harmonogram nadal wymagają odbioru. Aktualne środowisko używa isolated: publiczne sharing ON, prywatne OFF i organizacja z wybranymi projektami potwierdzone przez właściciela; enrollment potwierdzony, jeden syntetyczny test mini LIVE PASS (22 tokeny); Usage Dashboard potwierdził oba składniki w incentive tier. Hosted Storage PDF/DOCX oraz signed URL expiry PASS. Jeden zatwierdzony test oferty Scandit: LIVE schemat PASS, kontrola cytatów REJECTED_EVIDENCE; brak zaakceptowanej oceny. 96 testów unit/integration PASS, w tym odrzucenie pustych, zmyślonych i pochodzących z preferencji cytatów oraz zatrzymanie zadania po jednym błędzie AI UNKNOWN/RECORDED. Zaakceptowana analiza oferty nadal wymaga odbioru.

Hosted Storage acceptance (fikcyjne pliki, istniejący administrator; bez e-maili i AI):

```sh
node --conditions=react-server --env-file-if-exists=.env.local --import tsx scripts/verify-private-storage.ts --run-live
```

Skrypt zapisuje .data/private-storage-verification.json, usuwa własne fikcyjne pliki i wylogowuje wyłącznie swoją sesję. Nie testuje importu rzeczywistego CV ani całego procesu UI.
