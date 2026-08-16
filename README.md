# Full Form Living Dex

Works out where a Pokémon actually goes in your PC boxes when you are building a
living dex that includes **every form** — regional variants, gender differences,
and cosmetic sets like Furfrou's trims or Alcremie's creams.

The problem: the game shows you a dex number, but that number stops matching the
box position as soon as an earlier species expands into several forms.
Squawkabilly is dex #66, but its four plumages sit at positions 70–73. The drift
compounds, and by the end of a dex it is hundreds of slots wide. On top of that,
the Gen 8/9 DLC dexes never show you their own numbers at all — so for those you
have to search by name, and the answer is one position *per dex the species
appears in*.

## Install

```bash
pip install -e .
```

## Use

```bash
livingdex legends-za                            # section summary
livingdex scarlet-violet --offset 3             # leave 3 blank "inbox" boxes
livingdex legends-za --find zubat --line        # whole evolution line
livingdex scarlet-violet --find applin          # every dex it appears in
livingdex sword-shield --save                   # write data/layouts/
```

## The four games

| Game | Sections | Entries | Boxes |
|---|---|---|---|
| Sword/Shield | Galar 552 · Isle of Armor 259 · Crown Tundra 241 | 1052 | 37 |
| Scarlet/Violet | Paldea 541 · Kitakami 264 · Blueberry 373 | 1178 | 41 |
| Legends Z-A | Lumiose 298 · Hyperspace 163 | 461 | 16 |
| Legends Arceus | Hisui 369 | 369 | 13 |

## Layout rules

- 30 per box: `box = ceil(position / 30)`, `slot = ((position - 1) mod 30) + 1`
- Each dex section starts on a clean box boundary — the running total is padded
  up to the next multiple of 30 before the next section begins
- A species in the base dex and both DLC dexes gets a separate position in each
- `--offset N` leaves N blank boxes in front, shifting everything by 30N

## Form rules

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

## Validation status

| Game | Status |
|---|---|
| Legends Z-A | **Validated.** Lumiose 298 and Hyperspace 163 match a completed dex exactly, verified slot-by-slot against box screenshots. |
| Scarlet/Violet | Computed. **Unverified.** |
| Sword/Shield | Computed. **Unverified**, and assumes Urshifu takes one slot under rule 1. |
| Legends Arceus | Computed. **Unverified.** |

Assumptions Kalos never exercised, so nothing has tested them: Minior's 7
colours, Alcremie's 63 forms, and Gigantamax exclusion.

**Rule 1 defaults, unconfirmed.** Urshifu, Calyrex and Ogerpon are each given one
slot by the legendary rule. Urshifu's two styles are permanent rather than a
reversible toggle, and Ogerpon has four masks — so if either should occupy
several slots, the Sword/Shield and Scarlet/Violet totals move. Override by
lifting them out of rule 1.

**Storage capacity.** Scarlet/Violet needs 41 boxes here, and Sword/Shield 37. If
those exceed the in-game PC, a full-form dex for them can only live in Pokémon
HOME, and an offset is unaffordable in-game. Worth confirming against the actual
games — it does not change the arithmetic, but it changes how the tool is used.

## Layout

```
Dockerfile         runs the web app; at the repo root because the build context
                   needs data/layouts, and podman-compose 1.6.0 drops a
                   service's build.dockerfile override
docker-compose.yml one service, port 5173
web/               React + Vite + TypeScript front end
src/livingdex/     pokeapi (cached client) · rules · expand · sprites · layout · cli
data/rules.json    form rules as data, editable without touching Python
data/pokeapi-cache.json   pinned API snapshot (1.2 MB, pruned to used fields)
data/layouts/      generated layouts, one per game
tests/             regression tests pinned to the validated Z-A dex
scripts/           cache migration, pruning, sprite reporting
docs/FINDINGS.md   the research record and what each correction cost
```

Tests assert slot-level landmarks, not just totals. During development an
over-counted spiky-eared Pichu and an over-counted Zygarde cancelled into a total
that matched reality exactly while both rules were wrong — totals alone would
have passed.

## Web app

Search a Pokémon and it shows every position it occupies — one per dex it
appears in, which is the answer the Gen 8/9 DLC problem actually needs. Or don't
search at all and page through the boxes one at a time.

### Running it

Nothing needs installing on the host but a container runtime.

**Start it** (first run builds the image, which takes a minute):

```bash
podman-compose up -d --build
```

Then open <http://localhost:5173>.

**Stop it:**

```bash
podman-compose down
```

**Watch the logs:**

```bash
podman-compose logs -f web
```

Docker works identically — substitute `docker compose` for `podman-compose`.

If the Podman VM is not running yet, start it once per boot:

```bash
podman machine start
```

**When to rebuild.** Anything under `web/src` and `data/layouts` is bind-mounted
and reloads live, so ordinary work needs no rebuild. Re-run `up -d --build`
after changing `index.html`, `web/public/`, or dependencies.

### Running it without a container

Needs Node and pnpm on the host:

```bash
cd web && pnpm install && pnpm dev
```

### On a phone

The dev server already listens on all interfaces and the port is published, so
any device on the same Wi-Fi can reach it at `http://<your-computer-ip>:5173`.
Windows blocks that by default; allow it once, from an **admin** PowerShell:

```powershell
New-NetFirewallRule -DisplayName "livingdex 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
```

Open that address in Safari, then **Share → Add to Home Screen**. The app ships
a web manifest and icons, so it installs as a standalone app with its own icon
and no browser chrome. The layout is responsive, tap targets meet the 44px
minimum, and it pads around the notch and home indicator.

This needs the computer awake and on the same network. To use it anywhere,
build the static bundle and host it — `pnpm build` emits a fully static `dist/`
with no server behind it:

```bash
cd web && pnpm build
```

Search a Pokémon and it shows every position it occupies — one per dex it
appears in, which is the answer the Gen 8/9 DLC problem actually needs. The
whole box renders with the target highlighted and its neighbours drawn, so you
can confirm against the box on your screen rather than trusting a number.

- **Browse or search.** The box viewer pages through every box with ‹ › or a
  slider, labelled with the dex section it belongs to; tap any slot to identify
  it. Searching just jumps the same viewer to the right box.
- **Grouped results.** A dex number expands to between 1 and 63 entries;
  groups collapse to a one-line span and only fetch sprites when opened.
- **Box width toggle** — 6 wide as the mainline games draw it, 5 wide as
  Pokémon HOME does. The slot number is invariant; only the rendering changes.
- **Offset** applies as a uniform +30N shift, preserving each section's clean
  box start.
- **Verification status** sits beside the answer, so an unverified game says so
  wherever you are looking.

The app imports `data/layouts/` directly rather than keeping a copy, so a
rebuild can never leave it stale, and each game is a separate lazy-loaded chunk.

## Layout data contract

`data/layouts/<game>.json`. Every entry carries:

```json
{
  "species": "squawkabilly", "form": "squawkabilly-blue-plumage",
  "gender": null, "display_name": "Squawkabilly (Blue Plumage)",
  "sprite_url": "https://...", "sprite_tier": "artwork",
  "dex": "paldea", "dex_no": 210, "position": 268, "box": 9, "slot": 28
}
```

`sprite_tier` is `artwork`, `home` or `pixel`. Asset coverage is inverted from
need — the cosmetic sub-forms that most require visual disambiguation are
exactly the ones with only a pixel sprite. Run `python scripts/sprite_report.py`
for the per-game breakdown.
