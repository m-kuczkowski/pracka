<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Wspólny proces rekrutacji

Przed pierwszą pracą przeczytaj w całości [docs/handover/README.md](docs/handover/README.md) i rozdziały 01–12, `.data/PRZEKAZANIE-PRYWATNE.md`, `.data/form-guide.md`, a potem rozwiąż [sprawdzian](docs/handover/13-sprawdzian.md) (klucz jest w osobnym pliku). Skrót poleceń i konfiguracja: [docs/agents.md](docs/agents.md).

Repozytorium jest publiczne: danych kandydatki i plików z `.data/` nigdy tu nie zapisuj.

Na nowym komputerze, przed pierwszą pracą, wykonaj sekcję „Konfiguracja komputera (wykonuje agent)”: `npm ci`, potem `npm run review -- init --agent codex` (Codex) albo `--agent claude` (Claude Code). Najpierw rozpakuj prywatny ZIP w katalogu repozytorium. Klucze ani baza danych nie są potrzebne; panel działa lokalnie.
