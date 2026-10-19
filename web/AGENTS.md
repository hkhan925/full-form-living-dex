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
| `storage.ts` | Theme, shiny, per-game settings, and caught tracking in localStorage. |
| `export.ts` | The layout on screen as a CSV download or a printed checklist. |
| `caught.ts` | Caught counts per box, per dex and in all, for the layout on screen. |
| `state.ts` | The app's state and the named actions that change it, as a reducer: how game, box, tapped slot, search and dialogs interact. |
| `useApp.ts` | Holds that state, derives the layout and search from it, and runs the effects that follow it (loading, announcing, preloading, scrolling). |
| `App.tsx` | Composition. Components in `components/`; `HelpPanel` lists the keys and gestures, so keep it in step with them. |
| `offline.ts` | Registers the service worker, in production only, once the first box has its sprites, and tells it whether to keep the shiny sprites. |
| `preload.ts` | Loads and decodes the sprites of the boxes either side of the one on screen. |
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
- **Stored state:** `livingdex.settings.v1` holds a `Settings` object per game.
  Only add fields (stored values are merged over the defaults); renaming or
  removing one needs a new key. `livingdex.caught.v1` holds caught entry ids
  per game, `livingdex.caught-shiny.v1` the same for shiny, `livingdex.shiny.v1`
  whether shiny is on and `livingdex.tracking.v1` whether tracking is on; key progress by
  entry id, never by position. `index.html` reads `livingdex.theme.v1` before
  first paint, so keep it in step with `storage.ts`.
- **Box cells are keyed by slot** and reused while paging, so anything derived
  from an entry must come from props, not state initialised from them.

## Tests

`src/testCatalogs.ts` loads the committed catalogues synchronously. The
Z-A landmarks, the settings totals and the box invariants are in
`layout.test.ts`. `App.test.tsx` drives the real app in jsdom.

`e2e/` is Playwright against the built app (`pnpm build && pnpm e2e`), at a phone
and a desktop size in both themes. It checks the main paths still work and saves
a screenshot of each to `screenshots/`. The screenshots are for looking at, not
compared. CI runs the tests on every PR but attaches the screenshots only to a run
started by hand or one that failed.

## Offline and deploy

`sw.js` is the service worker template. The `offline` plugins in
`vite.config.ts` add `?v=<hash of the file>` to every sprite URL as the
catalogues are imported, and prepend the lists of files to cache to `sw.js`.
The worker keeps the app in a cache per deploy and the sprites in one cache that
outlives deploys, so a deploy downloads only the sprites that are new or
changed. Shiny sprites (`/sprites/shiny/`) are left out of the install and
cached only when the app posts `{ shiny: true }`; `{ shiny: false }` drops them.
The dev server never registers it, so use `pnpm build && pnpm preview`
to try offline behaviour. `public/_headers` is Cloudflare Pages config; it marks
`/assets/*` and `/sprites/*` immutable, which is only safe because both URLs
change with their contents.
