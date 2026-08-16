# Source spike: PokéAPI as the base dataset for a full-form living dex

## Verdict

PokéAPI is a usable skeleton and covers every target dex, but it cannot be used
naively — "one species = one row" is wrong in six distinct ways, and it has one
gap it cannot fill at all.

## Dex coverage (confirmed, entry counts verified)

| Dex | PokéAPI id | Dex numbers |
|---|---|---|
| Galar | `galar` | 400 |
| Isle of Armor | `isle-of-armor` | 211 |
| Crown Tundra | `crown-tundra` | 210 |
| Paldea | `paldea` | 400 |
| Kitakami | `kitakami` | 200 |
| Blueberry | `blueberry` | 243 |
| Lumiose City (Z-A) | `lumiose-city` | 232 |
| Hyperspace (Z-A DLC) | `hyperspace` | 132 |
| Hisui | `hisui` | 242 |

All present. `champions` also exists.

## The form tree is two levels, and both are needed

- **Regional variants and colour sets** live in `pokemon-species.varieties`
  (Slowpoke→2, Squawkabilly→4, Gourgeist→4, Ogerpon→4).
- **Cosmetic mass-forms** live one level deeper, in `pokemon.forms` →
  `pokemon-form` (Furfrou→10 trims, Unown→28 letters, Alcremie→63 sweets,
  Vivillon→20 patterns). These are **not** in `varieties`.

Using either level alone gives wrong counts in both directions.

## Anomaly table (each needs an explicit rule)

| Case | PokéAPI shape | Correct handling |
|---|---|---|
| Hippowdon, Hippopotas, Magikarp | `has_gender_differences`, 1 variety | multiply ×2 |
| Meowstic, Indeedee, Basculegion, Oinkologne | genders **are** varieties *and* flag is true | do NOT multiply — else 4 entries instead of 2 |
| Raichu vs Alolan Raichu | flag is species-level, but only base Raichu has a female sprite | gender is a **variety** property — use per-variety `sprites.front_female` |
| Minior | 14 varieties (7 meteor + 7 core), neither flagged battle-only | manual: 7 |
| Scatterbug, Spewpa | 20 pattern forms each | manual: 1 each — patterns share one sprite until Vivillon |
| Zygarde | `50`, `10`, `50-power-construct`, `10-power-construct` | Power Construct is an ability, not a sprite — likely 2 |
| Megas, Zacian-Crowned | `is_battle_only=true` | exclude (clean filter, works) |
| Pikachu | 17 varieties (caps, cosplay, GMax) | per-game allowlist required |
| Floette-Eternal | ordinary variety, no flag | unobtainable — manual exclude |

`sprites.front_female` per variety is the best gender discriminator found:
Raichu YES / Alolan Raichu null, Slowbro-Galar null. Must still be overridden by
the genders-are-varieties guard (meowstic-male reports a female sprite).

## The gap PokéAPI cannot fill

**Per-game form availability.** `pokemon-form.version_group` gives the version
group a form *debuted* in (`furfrou-kabuki` → `x-y`, `unown-q` → `gold-silver`),
not the games it is obtainable in. So PokéAPI cannot say whether Z-A includes all
10 Furfrou trims or all 20 Vivillon patterns.

Mitigation: do not source this exhaustively upfront. Start the per-game allowlist
empty and populate it from validation failures against dexes the user has already
physically built.

## Sprites

- Official artwork + HOME renders: present for **varieties**
  (`squawkabilly-blue-plumage`, `slowbro-galar` both YES).
- Form-level entries (Furfrou trims, Alcremie sweets): only small pixel
  `front_default` on `pokemon-form`. No artwork.
- `home.front_female` was null on every variety sampled.

Art coverage is inverted from need — the mass-forms that make this project hard
have the worst art. Build the UI around **box/HOME sprites** as primary; the user
is visually matching against their PC boxes, so box sprites are the more useful
asset anyway.

## VALIDATION RESULT (against the user's built Z-A dex in Pokémon HOME)

| Dex | Model | Actual (HOME box counts) | Status |
|---|---|---|---|
| Lumiose | 298 | 298 + 1 appendix | **exact** |
| Hyperspace | 163 | 163 | **exact** |

The 299th Lumiose entry is **Eternal Flower Floette** (`floette-eternal`), AZ's
end-of-game gift. Already excluded by the variety filter. It cannot evolve, is
unique, and the user deliberately parks it at the end of the last box rather than
beside the other five Floette — treat it as an out-of-band appendix, not a
numbered position. (The purple/gold marks seen on some sprites indicate use in
*Pokémon Champions* and carry no meaning for layout.)

Ordering verified slot-by-slot against screenshots: Lumiose box 7 (all 30, incl.
Female Venusaur at 11, Galarian Stunfisk at 19, Furfrou 20–29, Inkay at 30),
Lumiose box 3 rows 3–4, Lumiose box 10, Hyperspace boxes 2 and 6. Every checked
slot matches.

### Rules the validation established

1. **Legendary / mythical → exactly one slot**, whatever the form count. Catchable
   once per save, so variant forms can't be had with the player's own OT.
   Confirmed by Genesect (1, no Drives), Hoopa (1, no Unbound), Magearna (1, no
   Original Colour), Zygarde (1, no 10%). Use `is_legendary || is_mythical`.
   This replaced four separate per-species hacks with one rule.
2. **Exclusion must run at BOTH tree levels.** `pichu-spiky-eared` is a *form*
   under the pichu variety, not a variety — a variety-level filter misses it.
3. **Gender is a per-variety property.** Confirmed: Raichu M/F/Alolan = 3 slots,
   Alolan Raichu not gendered. Pikachu M/F = 2.
4. **Uncatchable forms are excluded**: Roaming Gimmighoul (collected as coins,
   never caught) — Gimmighoul gets 1 slot, not 2.
5. **Megas are excluded** — `is_battle_only` is the right filter. Z-A adds
   `zygarde-mega` and `floette-mega`; neither appears in the built dex.
6. Cosmetic mass-forms are fully included: Furfrou 10, Squawkabilly 4,
   Gourgeist/Pumpkaboo 4 each, Tatsugiri 3, Rotom 6, Flabébé line 5 each.

### The one open item

Lumiose Box 10 slot 29 (position 299) holds an entry **after Mewtwo**, the final
dex number — a Mega-looking sprite: white/grey body, crimson bow-shaped wings,
blue heart-tipped blade. It carries a purple/gold mark that Charizard (box 7 slot
14) and Tyranitar (box 10 slot 4) also carry, and most entries lack. Unidentified;
needs the user to name it.

## Lumiose calibration run

232 dex numbers → **302 entries → Box 11, slot 2**.

Confirmed by user: Furfrou 10 trims, Gourgeist line 4 sizes, **Vivillon 3 patterns
in Z-A** (Meadow, Marine, Garden) — the first entry in `GAME_FORMS`.

Still undecided:

| Species | Current | Alternative | Delta |
|---|---|---|---|
| Zygarde | 4 (`50`, `10`, and both again under Power Construct) | 2 | −2 |
| Flabébé / Floette / Florges | 5 flowers each | fewer, if Z-A restricts them | −n |

**Zygarde=2 would give exactly 300 — ten perfectly full boxes.** Suspicious enough
to be worth checking first; if the user's Z-A dex ends at Box 10 slot 30, that is
almost certainly the resolution.

Other landmark for cross-checking: Furfrou occupies positions 201–210, i.e. all of
Box 7 slots 21–30.

## Implication for SV / SwSh

Vivillon needed a per-game restriction that no amount of PokéAPI reading would have
revealed. Expect many more in the larger dexes. The `GAME_FORMS` table is therefore
the main correctness surface of the project, and each entry has to come from either
a built dex or a game-specific source — never from PokéAPI.

Note `zygarde-mega` and `floette-mega` exist in the data and were removed by the
battle-only filter — Z-A adds Megas, so the user's finished Z-A dex is the test
of whether excluding Megas is correct.

## Reproduce

`expand.py <dex-name>` — caches every PokéAPI response under `cache/`, writes
`<dex-name>.json` with per-species entry counts, positions, and rule notes.
`inspect.py <dex>.json <species>...` prints individual expansions.
