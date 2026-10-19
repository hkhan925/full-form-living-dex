# Full Form Living Dex

A web app that tells a player which PC box and slot each Pokémon goes in for a
living dex where every form has its own slot. The README covers what it does,
CONTRIBUTING.md how to run, test and release it; this file covers what you need
to change it safely.

## Shape

- `pipeline/` (Python) builds the data from PokéAPI: `livingdex build` writes
  `data/catalog/<game>.json`, `data/evolutions/<game>.json` and
  `web/public/sprites/`. See `pipeline/AGENTS.md`.
- `data/` is generated and committed. Never edit it by hand. A pipeline test
  fails if it differs from a fresh build.
- `web/` (React, Vite, TypeScript) imports `data/` directly and does everything
  else: applies settings, numbers boxes, searches. See `web/AGENTS.md`.
- `docs/research.md` records why each rule exists and what the finished Z-A dex
  confirmed. History belongs there or in git, not in code comments.

## Rules that hold the design together

- **Facts vs preferences.** What a game *contains* is a fact. Facts live in the
  pipeline (`pipeline/rules.json`, or code in `catalog.py`) and decide what is
  in a catalogue. What a player *wants to collect* is a preference, a setting in
  `web/src/layout.ts`. A catalogue carries every entry a setting could turn on,
  tagged, so never drop a candidate that a setting should control.
- **Per-game availability is never inferred.** A form belongs in a game if its
  save can hold it, however it gets there (caught, bred, or moved in through
  HOME). An entry in `rules.json` `game_exclusions` comes from the game's own
  data (its personal table as [PKHeX](https://github.com/kwsch/PKHeX) reads it), and one in `game_forms` from a finished dex, never from PokéAPI or
  guesswork. `pipeline/never_shiny.json` is PKHeX's encounter search too.
- **Positions are computed in one place**, `computeLayout` in
  `web/src/layout.ts`. Catalogues hold no positions.
- **The Legends Z-A landmarks are ground truth.** They were checked slot by slot
  against real boxes (`web/src/layout.test.ts`). If one fails, the rules
  drifted; fix the rules, don't update the number.
- **UI copy is a label, a number, or the answer.** No explanatory sentences in
  the interface; explanation goes in the README.

## Commands

| | |
|---|---|
| Web tests | `cd web && pnpm test` |
| Web typecheck + build | `cd web && pnpm build` |
| Browser tests + screenshots | `cd web && pnpm build && pnpm e2e` (into `web/screenshots/`) |
| Web dev server | `cd web && pnpm dev` (or `podman-compose up -d --build`) |
| Web lint + format check | `cd web && pnpm lint` (`pnpm format` fixes) |
| Pipeline tests | `cd pipeline && pytest` (after `pip install -e ".[test]"`) |
| Pipeline lint + format | `cd pipeline && ruff check . && ruff format .` |
| Rebuild data | `livingdex build` |

Run both suites and both linters before pushing. CI (`.github/workflows/ci.yml`) runs them on
every PR and deploys `main` to Cloudflare Pages. PRs don't deploy; a preview of a branch is a manual
run of the CI workflow on that branch (`workflow_dispatch`), and its summary lists the address.

To look at a change, run the browser tests locally and open the PNGs in `web/screenshots/`; a
cloud session has Chromium installed. CI attaches the `screenshots` artifact only to a manual run
(which also publishes the preview) or a failed one, and keeps it 3 days.

## Conventions

- Comments say what the code can't: a constraint, a quirk of upstream data. One
  or two lines. Don't narrate how the code got here.
- Commit subjects are one plain imperative sentence describing the change for a
  player or maintainer, e.g. "Mark gender on the cell and colour it in the
  name".
