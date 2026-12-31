<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Wspólny proces rekrutacji

**Najpierw sprawdź, czy w `.data/` są dane osoby, dla której masz pracować.** Gdy katalog jest pusty, zacznij od [docs/handover/00-nowa-osoba.md](docs/handover/00-nowa-osoba.md). Gdy są tam dane kogoś innego, zatrzymaj się: jedna kopia repozytorium = jedna osoba.

Przed pierwszą pracą przeczytaj w całości [docs/handover/README.md](docs/handover/README.md) i rozdziały 01–12 i 15, `.data/preferencje.md`, `.data/PRZEKAZANIE-PRYWATNE.md`, `.data/form-guide.md`, a potem rozwiąż [sprawdzian](docs/handover/13-sprawdzian.md) (klucz jest w osobnym pliku). Skrót poleceń i konfiguracja: [docs/agents.md](docs/agents.md).

**Wysyłka idzie lekkimi modelami, równolegle.** Użytkownik na stałe prosi o subagentów: mały model (Haiku) wypełnia, średni (Sonnet) sprawdza, po kilka ofert naraz ([rozdział 07](docs/handover/07-wysylka.md), „Fala”). Główny, największy model nie wypełnia formularzy; robi `start` i klika „Wyślij”. Cel: średnio do 40 s na ofertę.

Danych kandydatki i plików z `.data/` nigdy nie zapisuj w repozytorium, także gdy jest prywatne.

Na nowym komputerze, przed pierwszą pracą, wykonaj sekcję „Konfiguracja komputera (wykonuje agent)”: `npm ci`, potem `npm run review -- init --agent codex` (Codex) albo `--agent claude` (Claude Code). Jeśli przenosisz pracę tej samej osoby, najpierw rozpakuj jej prywatny ZIP w katalogu repozytorium. Klucze ani baza danych nie są potrzebne; panel działa lokalnie.
