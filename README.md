# JobPilot

## Agent, który szuka pracy: zacznij tutaj

Agent (Claude Code albo Codex) szuka ofert, robi do każdej osobne CV, czeka na Twoją akceptację w panelu i wysyła. Repozytorium działa dla dowolnej osoby; jej dane są tylko na jej komputerze, w katalogu `.data/`.

### Co przygotować (szczegóły: [konta i połączenia](docs/handover/konta-i-polaczenia.md))

| Krok | Co                                                                                            | Kto             |
| ---- | --------------------------------------------------------------------------------------------- | --------------- |
| 1    | Nowy **Gmail** tylko do szukania pracy                                                        | osoba           |
| 2    | Osobny **profil Chrome**, zalogowany tylko na tego Gmaila                                     | osoba           |
| 3    | Konta na **pracuj.pl** i **OLX** przez „Kontynuuj przez Google”                               | osoba           |
| 4    | Konektory **Gmail** i **Google Drive** w Claude (albo Codex), połączone z nowym Gmailem       | osoba           |
| 5    | Rozszerzenie **Claude in Chrome** w tym profilu, na tym samym koncie Claude                   | osoba           |
| 6    | Pobranie repozytorium: `git clone https://github.com/m-kuczkowski/pracka.git`, potem `npm ci` | agent           |
| 7    | **Arkusz** na Dysku Google nowego konta, z gotowego pliku startowego                          | osoba lub agent |
| 8    | CV, rozmowa o preferencjach, bank odpowiedzi                                                  | razem           |
| 9    | Próba wszystkich połączeń i jedno próbne CV                                                   | agent           |

Haseł nie podawaj na czacie. Jedna kopia repozytorium = jedna osoba.

### Pierwsza wiadomość do agenta

```text
Przeczytaj AGENTS.md i docs/handover/README.md. Zaczynamy z nową osobą: poprowadź mnie
krok po kroku przez docs/handover/konta-i-polaczenia.md, a potem 00-nowa-osoba.md.
Po każdym kroku sprawdź, czy działa. Niczego nie wysyłaj bez mojej akceptacji w panelu.
```

### Codzienna praca

| Napisz                                   | Co się stanie                                         |
| ---------------------------------------- | ----------------------------------------------------- |
| „Znajdź nowe oferty i stwórz CV do nich” | nowe wiersze w arkuszu i CV w panelu                  |
| „Gotowe, wysyłaj”                        | wysyłka wszystkich zaakceptowanych CV, po kilka naraz |
| „Co czeka na mnie?”                      | zaproszenia, pytania, kliknięcia, terminy             |

Formularze wypełniają szybkie, lekkie modele (Haiku), sprawdza je drugi model (Sonnet), a główny agent tylko zatwierdza i klika „Wyślij”. Cel: średnio do 40 sekund na ofertę ([wysyłka](docs/handover/07-wysylka.md)).

Pełna instrukcja dla agenta: [docs/handover/README.md](docs/handover/README.md). Przewodnik dla osoby: [dla-osoby.md](docs/handover/dla-osoby.md).

---

## Aplikacja webowa JobPilot (osobna część, niepotrzebna do powyższego)

Prywatny panel pracy w Szwajcarii dla maksymalnie dwóch zaproszonych osób. Obecnie skonfigurowano jednego administratora. Interfejs po polsku, oryginalne tytuły ofert po niemiecku/angielsku. Next.js 16.4, React 19.3, TypeScript strict, Tailwind 4, komponent Button oparty na wzorcu shadcn/Radix, Supabase Auth/PostgreSQL/Storage, OpenAI Responses API.

## Uruchomienie lokalne

Node.js 24 LTS i npm. Zależności są przypięte w `package-lock.json`.

```sh
npm ci
cp .env.example .env.local
npm run seed:demo
npm run dev
```

Otwórz http://127.0.0.1:3000/login i wybierz **Otwórz lokalne DEMO**. DEMO działa wyłącznie lokalnie; odmawia pracy na Vercel. Stan i pliki zapisują się w `.data/` (ignorowane przez Git, poza katalogiem publicznym). DEMO jest fikcyjne i nie wykonuje płatnych wywołań.

## Funkcje

- Dashboard, 15 fikcyjnych ofert, filtry, widoki tabel/kart, szczegóły, jawne wymagania i braki.
- Cztery publiczne ATS, zapytania Brave, watchlista 40 pracodawców, wyłączone niezweryfikowane źródła, zdrowie konektorów.
- Normalizacja, historia, deduplikacja, ponowne sprawdzanie linków, pięć składowych oceny, twarde wykluczenia.
- Dwie niezależne oceny publiczne i osobna ścieżka prywatnego CV. Tryb isolated wymaga dwóch kluczy; opcjonalny tryb shared używa jednego klucza przy sharing OFF, bez incentive. Produkcja używa dwóch różnych kluczy w trybie isolated.
- DOCX/PDF z tekstem, prywatne oryginały, proponowane fakty, weryfikacja, zachowawcze dopasowanie, nowe wersje, przegląd zmian, zatwierdzenie, eksport DOCX/PDF.
- Tracker, notatki, kontakt, daty aplikacji/rozmów/follow-up, powiązanie zatwierdzonego CV, tabela i tablica.
- Trwała kolejka, blokady, próby, budżety, raporty, backfill siedmiu dni, cron i niezależny worker.
- RLS, kontrola jednego lub dwóch UUID i członkostwa, CSRF, limitery, SSRF/DNS, walidacja plików, noindex, prywatne endpointy.
- Lokalny przegląd CV dla agentów (`npm run review`): podgląd CV i decyzje „Akceptuj”, „Popraw…” (opis poprawek) lub „Nie wysyłaj”. Agent przenosi je do arkusza jako „Zatwierdzona”, „Do poprawy” lub „Oferta odrzucona”. Szczegóły: [docs/agents.md](docs/agents.md). Pełny opis procesu z przykładami: [docs/handover/README.md](docs/handover/README.md).

## Sprawdzenie

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
npm run test:live
```

`test:live` wykonuje bezpłatny odczyt publicznego API Greenhouse Scandit; nie wymaga konta. Jeśli Chromium już istnieje, można ustawić `PLAYWRIGHT_CHROMIUM_EXECUTABLE` na jego plik wykonywalny. Testy E2E wymagają DEMO i uruchamiają serwer na localhost. Tworzą **wyłącznie fikcyjne** CV i aplikacje. `npm run fixtures` odtwarza dokumenty testowe.

Dokładne wyniki i ograniczenia oraz konfiguracja usług i harmonogramu (`IMPLEMENTATION_STATUS.md`, `DEPLOYMENT.md`) nie są dołączone do tego repozytorium. Bezpieczeństwo: [SECURITY.md](SECURITY.md), prywatność: [PRIVACY.md](PRIVACY.md), źródła: [SOURCES.md](SOURCES.md), koszty: [COSTS.md](COSTS.md), architektura: [ARCHITECTURE.md](ARCHITECTURE.md), testy: [TESTING.md](TESTING.md).

Projekt Vercel [jobpilot](https://vercel.com/m-kuczkowskis-projects/jobpilot) jest utworzony i połączony z kodem (Hobby, Next.js, Node 24, ochrona wdrożeń). Podłączono Supabase cmrcptwwauvahoqmuxxa, zastosowano obie migracje i zapisano zatwierdzone sekrety produkcyjne. Pierwszy rzeczywisty przebieg Scandit i raport: PASS. Nie utworzono płatnych zasobów; AI, Brave i automatyczny harmonogram pozostają wyłączone. `npm run launch:prepare` przygotowuje lokalny UUID i sekret cron; `npm run launch:check` wskazuje braki, a `npm run launch:check -- --live` wykonuje odczyty kontrolne po uzupełnieniu konfiguracji. Przed prawdziwym użyciem wykonaj odbiór w DEPLOYMENT.md.

Produkcja: [JobPilot](https://jobpilot-one-self.vercel.app). Wdrożenie `dpl_z6Gq3tLb7md2NQAcbYiP1Rfif73c` ma status READY i zostało promowane. Hosted `/login` zwraca 200 bez DEMO; anonimowe API zwracają 401, a rzeczywista sesja administratora odczytuje ofertę i raport. Własne hasło ustaw przez prywatny plik `.data/admin-activation-link.md`.
