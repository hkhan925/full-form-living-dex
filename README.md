# Full Form Living Dex

Works out where a Pokémon actually goes in your PC boxes when you are building a
living dex that includes **every form** — regional variants, gender differences,
and cosmetic sets like Furfrou's trims or Alcremie's creams.

The problem it solves: the game shows you a dex number, but that number stops
matching the box position as soon as an earlier species expands into several
forms. Squawkabilly is dex #66 but its four plumages sit at positions 70–73. The
drift compounds, and by the end of a dex it is hundreds of slots wide. On top of
that, the Gen 8/9 DLC dexes never show you their own numbers at all.

## Layout rules

- 30 Pokémon per box: `box = ceil(position / 30)`, `slot = ((position - 1) mod 30) + 1`
- Each dex section starts on a clean box boundary — the running total is padded
  up to the next multiple of 30 before the next section begins
- A species in the base dex and both DLC dexes gets a separate position in each
- `--offset N` leaves N blank "inbox" boxes in front, shifting everything by 30N

## Use

```bash
python layout.py legends-za                          # section summary
python layout.py scarlet-violet --offset 3 --save    # with 3 inbox boxes
python layout.py legends-za --find zubat --line      # whole evolution line
python layout.py scarlet-violet --find applin        # every dex it appears in
```

`expand.py <dex>` expands a single dex and reports per-species entry counts.
`overlap.py <layout.json> <species>` shows cross-dex repeats.

## Form rules

Derived from PokéAPI, then corrected against a physically completed dex:

1. **Legendaries and mythicals get exactly one slot**, whatever the form count —
   they are catchable once per save, so the variant forms cannot be obtained with
   your own OT. Covers Genesect's Drives, Hoopa Unbound, Magearna Original
   Colour, Zygarde 10%, Ogerpon's masks, Urshifu's styles, Calyrex's riders.
2. **The form tree has two levels and exclusions must run at both.** Regional
   variants live in `varieties`; cosmetic sets (Furfrou trims, Unown letters,
   Alcremie creams) live one level deeper in `forms`. Spiky-eared Pichu is a
   *form*, so a variety-level filter misses it.
3. **Gender is a per-variety property, not per-species.** Raichu has a female
   sprite; Alolan Raichu does not, though the species flag covers both.
4. **Battle-only forms are excluded** — Megas, Zacian Crowned. Uncatchable forms
   too: Roaming Gimmighoul is collected as coins, never caught.
5. **Cosmetic sets are fully included.** Furfrou 10, Squawkabilly 4, Gourgeist
   and Pumpkaboo 4 each, Rotom 6, Alcremie 63.

Per-game form availability is the one thing PokéAPI cannot express — it records
where a form debuted, not where it is obtainable. Z-A offers only 3 Vivillon
patterns out of 20. Those live in `GAME_FORMS` in `expand.py` and are added from
validation against real boxes, never inferred.

## Validation status

| Game | Status |
|---|---|
| Legends Z-A | **Validated.** Lumiose 298 and Hyperspace 163 both match a completed dex exactly, verified slot-by-slot across five box screenshots. |
| Scarlet/Violet | Computed (Paldea 541, Kitakami 264, Blueberry 373 = 1178 entries / 41 boxes). **Unverified.** |
| Sword/Shield | Not built. |
| Legends Arceus | Not built. |

Assumptions that Kalos never exercised, so nothing has tested them: Minior's 7
colours, Alcremie's 63 forms, and Gigantamax exclusion.

`cache/` holds pinned PokéAPI responses. It is committed on purpose — rebuilds
are instant and reproducible instead of a multi-minute crawl.
