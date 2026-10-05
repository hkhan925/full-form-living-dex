# pipeline/

Builds everything the web app reads. Python 3.11+, one dependency (Pillow).

## Flow

`livingdex build` (`livingdex/cli.py`) runs, in order:

1. `catalog.build_catalog(game)` for each game in `catalog.GAMES`. For each
   dex number in each dex, `expand_species` applies the form rules and returns
   the entries with their tags (`legendary_alt`, `appendix`, `repeat`,
   `reducible`/`reduce_rank`, `never_shiny` from `never_shiny.json`). Appendix
   entries go to the end of their section.
   Each entry gets an `id` (`entry_id`) that saved state can key on, so never
   change how one is built without a migration in `web/`.
2. `evolution.build(forms)` resolves every catalogue form's evolution line and
   each game's conditions; `evolution.for_game` cuts one file per game from it.
3. `obtain.methods` tags each entry with how its game gives it (`how`), from
   `encounters.json` and the game's evolution lines.
4. `sprites.sync` downloads any missing sprite into `web/public/sprites/` as
   160px WebP and deletes unreferenced ones. It runs before anything is
   written, so a failed download leaves `data/` untouched.
5. Writes `data/catalog/*.json` (one entry per line, so rule changes diff
   cleanly) and `data/evolutions/*.json`, then saves the API cache.

## Modules

| | |
|---|---|
| `pokeapi.py` | `get()` reads from `pokeapi-cache.json` and fetches only on a miss. Every response is pruned to the fields the pipeline reads. |
| `rules.py` | Accessors for `rules.json`, `never_shiny.json` and `gender_differences.json` (what tells each species' sexes apart, emitted as `sexes` on both entries) and `form_differences.json` (the same for forms that look alike from the front, emitted as `forms`). |
| `catalog.py` | Games, dex labels, form expansion, catalogue format. |
| `names.py` | Species names, form labels, display names. |
| `sprites.py` | Picture choice per entry, Bulbapedia overrides, local copies. |
| `evolution.py` | Chains → per-form lines and per-game condition text. |
| `obtain.py` | How each game gives each form (`how` on an entry): `encounters.json`, then evolving, breeding and form changes. |
| `links.py` | `livingdex check-links`: every Bulbapedia link against the live wiki. |

## Changing things

- **A form rule.** Prefer data in `rules.json` over code. Run `livingdex build`,
  then both test suites. The web Z-A tests are the check that matters.
- **Reading a new PokéAPI field.** Add it to the pruner in `pokeapi.py`. The
  cached responses were pruned without it, so delete the affected entries from
  `pokeapi-cache.json` and rebuild; the build fetches them again.
- **A new game.** Add it to `GAMES` and `DEX_LABELS` in `catalog.py`,
  `VERSION_GROUPS` in `evolution.py` and `GAMES` in `web/src/catalog.ts`. Run
  `livingdex build`, then `livingdex check-links`.
- `tests/` read the committed `data/`. `test_catalog.py` also rebuilds from the
  cache in memory and compares, which catches uncommitted rule or code changes.
