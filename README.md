# Full Form Living Dex

Works out where a Pokémon actually goes in your PC boxes when you are building a
living dex that includes **every form** — regional variants, gender differences,
and cosmetic sets like Furfrou's trims or Alcremie's creams.

The game shows you a dex number, but that number stops matching the box position
as soon as an earlier species expands into several forms. Squawkabilly is dex
#66, but its four plumages sit at positions 70–73. The drift compounds, and by
the end of a dex it is hundreds of slots wide.

The Gen 8/9 DLC dexes make it worse: they never show you their own numbers at
all. So there you search by name — and the answer is one position *per dex the
species appears in*, because a full living dex wants a copy in each.

| Game | Sections | Entries | Boxes |
|---|---|---|---|
| Sword/Shield | Galar 552 · Isle of Armor 259 · Crown Tundra 241 | 1052 | 37 |
| Scarlet/Violet | Paldea 541 · Kitakami 264 · Blueberry 373 | 1178 | 41 |
| Legends Z-A | Lumiose 298 · Hyperspace 163 | 461 | 16 |
| Legends Arceus | Hisui 369 | 369 | 13 |

---

## Setup

Two independent pieces. **You almost certainly only want the first.**

| | What it is | Needs |
|---|---|---|
| **Web app** | The thing you actually use. Reads the generated layouts. | A container runtime |
| **Data pipeline** | Regenerates the catalogue from PokéAPI. Only needed when a rule or a game changes. | Python 3.11+ |

The catalogues are committed, so the web app runs without ever touching Python.

### Web app — Podman or Docker

Nothing to install on the host but the container runtime. Start it (the first
run builds the image, which takes a minute):

```bash
podman-compose up -d --build
```

Open <http://localhost:5173>. Stop it with:

```bash
podman-compose down
```

Follow the logs with:

```bash
podman-compose logs -f web
```

Docker works identically — substitute `docker compose` for `podman-compose`. If
the Podman VM is cold, start it once per boot:

```bash
podman machine start
```

**Rebuilding.** `web/src` and `data/catalog` are bind-mounted and reload live,
so ordinary work needs no rebuild. Re-run `up -d --build` only after changing
`web/index.html`, `web/public/`, or dependencies.

To run it without a container instead — this needs Node and pnpm on the host:

```bash
cd web && pnpm install && pnpm dev
```

### Data pipeline — Python

Only needed to regenerate `data/catalog/`. Install the package:

```bash
pip install -e ".[sprites]"
```

(The `sprites` extra pulls in Pillow, needed only by the sprite fetcher. The
layout engine itself has no third-party dependencies.)

That provides a `livingdex` command:

```bash
livingdex legends-za                          # section summary
livingdex scarlet-violet --offset 3           # leave 3 blank "inbox" boxes
livingdex legends-za --find zubat --line      # whole evolution line
livingdex scarlet-violet --find applin        # every dex it appears in
livingdex sword-shield --save                 # write data/catalog/
```

It takes the same settings the app does, so the CLI and the UI can be compared
directly:

```bash
livingdex legends-za --appendix               # include Eternal Flower Floette
livingdex sword-shield --reduce alcremie=one  # one Alcremie instead of 63
livingdex scarlet-violet --legendary-forms all
livingdex sword-shield --no-dlc-repeats       # one slot per species per game
```

Run the tests with:

```bash
python -m pytest
```

PokéAPI responses are cached in a committed snapshot, so builds and tests are
offline and instant. After regenerating a catalogue, five follow-ups:

```bash
python scripts/fetch_chains.py       # pull any evolution chain the dex newly touches
python scripts/prune_cache.py        # shrink the API snapshot
python scripts/fetch_sprites.py      # download new sprites, re-point the catalogue
python scripts/build_evolutions.py   # rewrite data/evolutions.json
python scripts/gen_conformance.py    # refresh the Python/TypeScript fixture
python scripts/check_bulbapedia.py   # confirm every species still links somewhere
```

`fetch_chains.py` and `check_bulbapedia.py` are the two that need a network.
The Bulbapedia one asks that wiki directly: a new dex brings species whose page
titles the link table has never been checked against, and a wrong title is a
link that looks fine and goes nowhere.

**Order matters at both ends.** `fetch_chains.py` runs before the pruner
because it fetches full responses that the pruner then shrinks;
`build_evolutions.py` runs after it, and after the catalogues, because it is
keyed by the forms the catalogues hold.

**`fetch_sprites.py` matters.** Rebuilding a catalogue writes upstream sprite
URLs back into it; the fetcher downloads anything new and rewrites them to
`/sprites/...` again. Skipping it leaves the app hotlinking. A test enforces
this, so the suite fails rather than the browser.

---

## Using the web app

Search a Pokémon and it shows every position it occupies. The whole box renders
with the target highlighted and its neighbours drawn, so you can confirm against
the box on your screen rather than trusting a number.

- **Browse or search.** The box viewer pages through every box with ‹ ›, the
  arrow keys, or the wheel over the box, and each is labelled with the dex
  section it belongs to; tap any slot to identify it. Searching jumps the same
  viewer to the right box and lights the matching slots, playing the rest of the
  box down rather than hiding it. The wheel is bound to the box alone, so a long
  result list keeps its own scrolling.
- **The rail** under the box is every box in the game, banded by dex and
  weighted by size, so you can see where you are and how much of the game each
  dex is. A search marks the whole span a run covers before you page into it.
- **Grouped results.** A dex number expands to between 1 and 63 entries. The
  span comes first at full size, then every form; a run gets a rule wherever it
  crosses into a new box, because filling one box is the unit of work.
- **Box width toggle** — 6 wide, as the mainline games and HOME on Switch draw a
  box, or 5 wide as HOME does on mobile. A box is 30 either way and the slot
  number is invariant; only the rendering changes.
- **Light or dark**, remembered per device and following the system setting
  until you choose.
- **Offset** applies as a uniform +30N shift, preserving each section's clean box
  start.
- **Verification status** sits beside the answer, so an unverified game says so
  wherever you are looking.
- **Settings** decide what counts as a slot, per game — see below.

The app imports `data/catalog/` directly rather than keeping a copy, so a rebuild
can never leave it stale, and each game is a separate lazy-loaded chunk.

### Settings

Positions are recomputed live, so a setting takes effect immediately — the whole
reason positions are derived rather than stored. Settings are **per game**, since
DLC repeats only exist for Sword/Shield and Scarlet/Violet, Unown only matters in
Legends Arceus, and each dex has its own shape. Toggles that cannot affect the
game on screen are hidden rather than greyed out.

| Setting | Default | Effect |
|---|---|---|
| A slot for every legendary form | off | On, Ogerpon's four masks and Urshifu's two styles each take a slot. Off, a legendary gets as many slots as it can be caught times per save — one. |
| Gender differences | on | Every documented difference, however subtle. |
| A slot in every dex it appears in | on | Off, one slot per species per game. The largest single change: −265 in Scarlet/Violet, −284 in Sword/Shield. |
| Storable extras | off | Eternal Flower Floette, placed after the last numbered slot. |
| Alcremie | every form | 63 = 9 creams × 7 sweets. "9 creams" fixes the sweet; "just one" keeps the default. |
| Unown, Vivillon | every form | All 28 letters / 20 patterns, or one. |
| Inbox offset | 0 | Blank boxes in front, a uniform +30N. |

Only Alcremie, Unown and Vivillon are adjustable. Furfrou's 10 trims and Minior's
7 colours are small enough to just collect, so they are deliberately not toggles.

Settings persist in `localStorage`, keyed by game.

**Sprites are served locally**, from `web/public/sprites` — no request leaves the
machine at render time, and the app works offline. They are downscaled to 160px
WebP (about 2× the largest size the UI ever draws) which puts the whole 1307-file
set at ~8 MB instead of the ~173 MB the originals would cost. Each entry also
keeps its upstream URL in `sprite_source` as a render fallback.

### On a phone

The built app is published to Cloudflare Pages on every push to `main`, by
[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml). Open
`https://full-form-living-dex.pages.dev` in Safari, then **Share → Add to Home
Screen**. It installs standalone, with its own icon and no browser chrome.

**It works offline.** On first open a service worker caches the whole app,
sprites included (about 13 MB, once), so it keeps working in airplane mode or on
no signal. A new deploy downloads in the background the next time the app comes
to the foreground, and the app reloads onto it by itself once it has.

The home-screen app keeps its own storage, separate from Safari's, so settings
chosen in Safari do not carry over to it.

**One-time Cloudflare setup.** Until the two secrets below exist, the workflow
still tests and builds on every push to `main`, and skips only the upload.

1. Create a free account at <https://dash.cloudflare.com>.
2. Copy the **Account ID** from the right-hand side of the account's overview page.
3. **My Profile → API Tokens → Create Token → Create Custom Token**. Give it one
   permission, **Account → Cloudflare Pages → Edit**, and create it.
4. In this repo on GitHub, **Settings → Secrets and variables → Actions**, add
   `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN`.
5. **Actions → Deploy web app → Run workflow**, or push to `main`. The first run
   creates the Pages project. If the `full-form-living-dex.pages.dev` subdomain
   is taken, Cloudflare adds a suffix; the run log prints the real address.

A pull request deploys a preview at its own address, printed at the end of the
**Upload to Cloudflare Pages** step, so a change can be tried on the phone
before it reaches `main`.

**Who can see it.** The URL is unlisted and every response carries
`X-Robots-Tag: noindex`, so search engines leave it alone, but anyone with the
link can open it. The sprites are Nintendo's, so to lock it down, put Cloudflare
Access in front: **Zero Trust → Access → Applications → Add → Self-hosted**, with the
`pages.dev` domain and a policy allowing your email. One catch: the app opens
from its cache without asking the server, so once the Access login lapses,
updates stop arriving silently until you sign in again. Set a long session
duration.

**Without Cloudflare**, on the same Wi-Fi as the computer running the container.
The dev server listens on all interfaces and the port is published, so the phone
can reach it at `http://<your-computer-ip>:5173`. Windows blocks that by default;
allow it once from an **admin** PowerShell:

```powershell
New-NetFirewallRule -DisplayName "livingdex 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
```

That route has no offline mode: the dev server never registers the service
worker.

To serve the build anywhere else, `cd web && pnpm build` writes a fully static
`web/dist/` with no server behind it. `pnpm preview` serves it locally,
service worker included.

---

## How positions are computed

### Box arithmetic

- 30 per box: `box = ceil(position / 30)`, `slot = ((position - 1) mod 30) + 1`
- Each dex section starts on a clean box boundary — the running total is padded
  up to the next multiple of 30 before the next section begins
- A species in the base dex and both DLC dexes gets a separate position in each
- An offset of N leaves N blank boxes in front, shifting everything by 30N,
  which preserves those clean section starts

### Form rules

Derived from PokéAPI, then corrected against a physically completed dex.

1. **Legendaries and mythicals get exactly one slot**, whatever the form count —
   catchable once per save, so the variants cannot be had with your own OT.
   Covers Genesect's Drives, Hoopa Unbound, Magearna Original Colour, Zygarde
   10%, Ogerpon's masks, Urshifu's styles, Calyrex's riders.
2. **The form tree has two levels and exclusions must run at both.** Regional
   variants live in `varieties`; cosmetic sets (Furfrou trims, Unown letters,
   Alcremie creams) live one level deeper in `forms`. Spiky-eared Pichu is a
   *form*, so a variety-level filter misses it.
3. **Gender is a per-variety property, not per-species.** Raichu has a female
   sprite; Alolan Raichu does not, though the species flag covers both.
4. **Battle-only and uncatchable forms are excluded** — Megas, Zacian Crowned,
   and Roaming Gimmighoul (collected as coins, never caught).
5. **Cosmetic sets are fully included.** Furfrou 10, Squawkabilly 4, Gourgeist
   and Pumpkaboo 4 each, Rotom 6, Alcremie 63.

Per-game form availability is the one thing PokéAPI cannot express — it records
where a form *debuted*, not where it is obtainable. Z-A offers 3 Vivillon
patterns out of 20. Those live in [`data/rules.json`](data/rules.json) and are
added from validation against real boxes, never inferred.

---

## Validation status

| Game | Status |
|---|---|
| Legends Z-A | **Verified.** Lumiose 298 and Hyperspace 163 match a completed dex exactly, checked slot-by-slot against box screenshots. |
| Scarlet/Violet | Computed. **Unverified.** |
| Sword/Shield | Computed. **Unverified**, and assumes Urshifu takes one slot. |
| Legends Arceus | Computed. **Unverified.** |

Three assumptions Kalos never exercised, so nothing has tested them: Minior's 7
colours, Alcremie's 63 forms, and Gigantamax exclusion.

**Rule 1 defaults, unconfirmed.** Urshifu, Calyrex and Ogerpon each get one slot
from the legendary rule. Urshifu's two styles are permanent rather than a
reversible toggle, and Ogerpon has four masks — so if either should occupy
several slots, the Sword/Shield and Scarlet/Violet totals move. Override by
lifting them out of rule 1.

**Storage capacity.** Scarlet/Violet needs 41 boxes here and Sword/Shield 37. If
those exceed the in-game PC, a full-form dex for them can only live in Pokémon
HOME, and an offset is unaffordable in-game. It does not change the arithmetic,
but it changes how the tool is used.

---

## Repository map

```
web/                     React + Vite + TypeScript front end
src/livingdex/           pokeapi · rules · expand · sprites · catalog · settings · layout ·
                         evolution · cli
data/rules.json          form rules as data, editable without touching Python
data/pokeapi-cache.json  pinned API snapshot (1.6 MB, pruned to used fields)
data/catalog/            generated catalogues, one per game
data/evolutions.json     every form's evolution line, already answered per game
web/public/sprites/      1363 local sprites, 160px WebP (~8 MB)
web/public/fonts/        self-hosted IBM Plex subsets, so no CDN at runtime
tests/                   regression tests pinned to the verified Z-A dex
scripts/                 sprite fetch, chain fetch, cache pruning, evolution build,
                         conformance fixture, audit, Bulbapedia link check
docs/FINDINGS.md         the research record and what each correction cost
web/sw.js                offline service worker; the build stamps in what it caches
Dockerfile               runs the web app
docker-compose.yml       one service, port 5173
.github/workflows/       deploy.yml: test, build, publish to Cloudflare Pages
```

The `Dockerfile` sits at the repo root rather than in `web/` because the build
context has to include `data/catalog`, and podman-compose 1.6.0 silently drops a
service's `build.dockerfile` override — so it must be where the default lookup
finds it.

Tests assert slot-level landmarks, not just totals. During development an
over-counted spiky-eared Pichu and an over-counted Zygarde cancelled into a total
that matched reality exactly while both rules were wrong; totals alone would have
passed.

---

## Catalogue data contract

`data/catalog/<game>.json` is what the web app — or anything else — consumes.

**It carries no positions.** A position depends on which entries are included,
and that is a per-player setting; storing them was what made toggles impossible,
since switching Alcremie off shifts the 366 Galar entries after it by 62 slots.
So the catalogue is the ordered *candidates* with the tags a setting acts on, and
`compute_layout` (Python) or `computeLayout` (TypeScript) numbers them.

Anything absent from the catalogue can never be switched on, so it deliberately
includes entries the defaults exclude. Facts still stay out: a Mega cannot sit in
a box, Roaming Gimmighoul cannot be caught, and Z-A does not contain 17 of
Vivillon's patterns.

```json
{
  "species": "squawkabilly", "form": "squawkabilly-blue-plumage",
  "gender": null, "species_name": "Squawkabilly",
  "display_name": "Squawkabilly (Blue Plumage)",
  "sprite_url": "/sprites/other-official-artwork-931.webp",
  "sprite_source": "https://raw.githubusercontent.com/...",
  "sprite_tier": "artwork",
  "dex": "paldea", "dex_no": 210,
  "legendary_alt": false, "appendix": false,
  "reducible": null, "reduce_rank": 0, "repeat": false
}
```

`species_name` and `display_name` are the names PokéAPI gives, not names
rebuilt from the slug. A slug is the English name with its punctuation dropped
and its spaces hyphenated, so reconstructing from it produces "Flabebe" for
Flabébé and "Mr Mime" for Mr. Mime. Form labels come from the same place, which
is the difference between Calyrex "Ice" and Calyrex "Ice Rider".

Search therefore has to fold: accents come off, apostrophes close up, and
anything else unreachable from a keyboard becomes a space. Both implementations
do it — `fold()` in `src/livingdex/layout.py` and in `web/src/search.ts` — and
both keep matching the slug alongside the name, because "Nidoran♀" folds to
"nidoran" and only the slug carries the gender.

The layout maths exists twice — Python for the CLI and the verified regression
tests, TypeScript so settings apply without a rebuild. `scripts/gen_conformance.py`
records what Python produces for 40 game/settings combinations and
`web/src/conformance.test.ts` replays them, so the two cannot drift apart.

`sprite_tier` is `artwork`, `home` or `pixel`. Asset coverage is inverted from
need — the cosmetic sub-forms that most require visual disambiguation are exactly
the ones with only a pixel sprite. Run `python scripts/sprite_report.py` for the
per-game breakdown.
