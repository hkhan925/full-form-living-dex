# web/

React 18, Vite 6, TypeScript, Vitest with jsdom, Playwright. pnpm only.

## Modules (`src/`)

| | |
|---|---|
| `catalog.ts` | Catalogue types, `GAMES` (names, generation, version colours, box size), lazy loading. |
| `layout.ts` | Settings, `includes`, `computeLayout`, box and grid arithmetic. The only place positions are computed. |
| `search.ts` | Name and dex-number search, grouped by species and dex; typo tolerance, and the other games a search that finds nothing lands in. |
| `evolution.ts` | Loads the game's `data/evolutions/<game>.json` on first use; lines and stages. |
| `options.ts` | What each setting would change in a game, for the settings panel. |
| `format.ts` | Text: spans, form labels, gender, Bulbapedia URLs. |
| `storage.ts` | Per-game settings, caught tracking and shiny in the Maypop app's KV store, per player; the theme in localStorage. |
| `export.ts` | The layout on screen as a CSV download or a printed checklist. |
| `caught.ts` | Caught counts per box, per dex and in all, for the layout on screen. |
| `state.ts` | The app's state and the named actions that change it, as a reducer: how game, box, tapped slot, search and dialogs interact. |
| `useApp.ts` | Holds that state, derives the layout and search from it, and runs the effects that follow it (loading, announcing, preloading, scrolling). |
| `App.tsx` | Composition. Components in `components/`; `HelpPanel` lists the keys and gestures, so keep it in step with them. |
| `sprites.ts` | Sprite path to data URI: `useSprite` loads the bucket holding it, lazily for lists that run off screen. |
| `preload.ts` | Loads and decodes the sprites of the box on screen and the boxes either side. |
| `useShortcuts.ts` | `/`, `G`, `S`, `Z` and `?` from anywhere, and up/down through the panel's buttons. The box's own arrow keys are the `moveCursor` action. |
| `useModal.ts` | Focus, inert background and Escape for the game sheet, settings and help dialogs. |
| `reveal.ts` | On a phone, scrolls the box or panel back on screen when the other changes it. |
| `main.tsx` | Entry point. |

## Conventions

- **Copy:** every string on screen is a label, a number, or the answer.
- **CSS** is one file, `src/styles.css`. Colours and radii are custom
  properties on `:root`, redefined under `:root[data-theme="light"]`; use a
  token, never a literal colour. Class names are `block__element`, modifiers
  `block--modifier`, states `is-active`/`is-here`/`is-dirty`.
- **Stored state:** per-game settings, caught and caught-shiny entry ids per
  game, and the shiny and tracking prefs are Maypop KV values under
  `private/<user id>/` (names in `storage.ts`). Only add `Settings` fields
  (stored values are merged over the defaults); renaming or removing one needs
  a new name. Key progress by entry id, never by position. Only the theme stays
  in localStorage, as `livingdex.theme.v1`, which `index.html` reads before
  first paint, so keep it in step with `storage.ts`.
- **Box cells are keyed by slot** and reused while paging, so anything derived
  from an entry must come from props, not state initialised from them.

## Tests

`src/testCatalogs.ts` loads the committed catalogues synchronously. The
Z-A landmarks, the settings totals and the box invariants are in
`layout.test.ts`. `App.test.tsx` drives the real app in jsdom. There a sprite
path resolves to itself (`src/test-setup.ts`); `sprites.test.tsx` loads real
buckets.

`e2e/` is Playwright against the dev server inside its local Maypop host
(`pnpm e2e`), at a phone and a desktop size in both themes. It checks the main
paths still work and saves a screenshot of each to `screenshots/`. The
screenshots are for looking at, not compared. CI runs the tests on every PR but attaches the screenshots only to a run
started by hand or one that failed.

## Sprites

Maypop serves a build of at most 200 files and registers its own service worker
at `/`, so the app has no worker (and no offline mode) and its ~3,000 sprites
cannot be files of their own. They live in `sprites/`, outside `public/`, which
is copied verbatim. The `sprites` plugin in `vite.config.ts` packs them into
chunks of data URIs, one per range of national dex numbers, shiny ones apart so
a player who never turns shiny on never downloads them. Catalogues name a
sprite by path (`/sprites/…`), and `sprites.ts` resolves the path once its
bucket is in; until then `Sprite` draws a blank of the same size, so a reused
box cell never shows the previous box's sprite. The build fails if the files and
the catalogues disagree; `livingdex build` keeps them in step.
