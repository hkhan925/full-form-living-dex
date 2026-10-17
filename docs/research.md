# Research record

Why the pipeline's rules are what they are, and how each was established. The
rules themselves live in [`pipeline/rules.json`](../pipeline/rules.json) and
[`pipeline/livingdex/catalog.py`](../pipeline/livingdex/catalog.py).

Start here before changing a rule: each one below names the case that settled
it, so a change that breaks one of those cases is a change to the facts, not a
tidy-up.

**Contents**

- [PokéAPI as the source](#pokéapi-as-the-source)
- [The form tree has two levels](#the-form-tree-has-two-levels)
- [Rules, and the case that established each](#rules-and-the-case-that-established-each)
- [Per-game availability](#per-game-availability): [Pokémon HOME](#pokémon-home),
  [Outside help](#outside-help), [How to get it](#how-to-get-it)
- [Sprites](#sprites): [What tells the sexes apart](#what-tells-the-sexes-apart),
  [Forms that look alike from the front](#forms-that-look-alike-from-the-front),
  [Never shiny](#never-shiny)
- [Names](#names)
- [Evolution lines](#evolution-lines)
- [Validation: Legends Z-A](#validation-legends-z-a)
- [Open questions](#open-questions)

## PokéAPI as the source

PokéAPI has every dex this project covers:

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
| Sinnoh (BDSP) | `original-sinnoh` | 151 |
| National (BDSP) | `national`, cut at 493 | 493 |
| Kanto (Let's Go) | `letsgo-kanto` | 153 |
| Kanto (FireRed/LeafGreen) | `kanto` | 151 |
| Hoenn (Ruby/Sapphire) | `hoenn` | 202 |
| National (Gen III) | `national`, cut at 386 | 386 |
| Kanto (Red/Blue/Yellow) | `kanto` | 151 |
| Johto (Gold/Silver/Crystal) | `original-johto` | 251 |
| Sinnoh (Diamond/Pearl) | `original-sinnoh` | 151 |
| Sinnoh (Platinum) | `extended-sinnoh` | 210 |
| Johto (HeartGold/SoulSilver) | `updated-johto` | 256 |
| Unova (Black/White) | `original-unova` | 156, from Victini at 0 |
| Unova (Black 2/White 2) | `updated-unova` | 301 |
| Central, Coastal, Mountain Kalos (X/Y) | `kalos-central`, `kalos-coastal`, `kalos-mountain` | 457 |
| Hoenn (Omega Ruby/Alpha Sapphire) | `updated-hoenn` | 211 |
| Alola (Sun/Moon, Ultra Sun/Ultra Moon) | `original-alola`, `updated-alola` | 302, 403 |
| National (Gen II to VII) | `national`, cut at 251, 386, 493, 649, 721, 802, 807 | |
| National (HOME) | `national` | 1025 |

PokéAPI's `national` dex runs to the newest species, so BDSP's is cut at
Arceus and the Gen III games' at Deoxys (`DEX_END` in `catalog.py`). `extended-sinnoh` is Platinum's dex, not
BDSP's.

It is a usable skeleton but can't be read naively. "One species, one slot" is
wrong in several ways, and one question (which forms a game offers) it can't
answer at all.

## The form tree has two levels

- **Varieties** (`pokemon-species.varieties`) hold regional forms and some
  colour sets: Slowpoke 2, Squawkabilly 4, Gourgeist 4, Ogerpon 4.
- **Forms** (`pokemon.forms` → `pokemon-form`) hold cosmetic sets one level
  deeper: Furfrou 10 trims, Unown 28 letters, Alcremie 63 sweets, Vivillon 20
  patterns. These are not varieties.

Either level on its own miscounts in both directions, and exclusions have to run
at both. Spiky-eared Pichu is a *form* of the `pichu` variety, so a variety
filter alone misses it.

## Rules, and the case that established each

| Case | PokéAPI shape | Rule |
|---|---|---|
| Legendaries and mythicals | several varieties/forms | **One slot**, the default form. Each is caught once per save, so the other forms can't carry your own OT. Confirmed on Zygarde, Genesect, Hoopa and Magearna in the finished Z-A dex. The other forms stay in the catalogue behind a setting. A regional variant is not one of those forms: Galarian Articuno, Zapdos and Moltres are caught separately from the Kanto birds, so each gets its own slot. |
| Hippowdon, Venusaur, Pikachu… | `front_female` sprite on the variety | Two slots, ♂ and ♀. |
| Raichu vs Alolan Raichu | species-level gender flag covers both | Gender is read **per variety** from `sprites.front_female`: Raichu ♂/♀ plus Alolan Raichu makes 3. |
| Meowstic, Indeedee, Basculegion, Oinkologne | the sexes are varieties *and* the variety has a female sprite | Don't multiply again, or 2 becomes 4. |
| Megas, Zacian Crowned | `is_battle_only` / `is_mega` | Excluded. Z-A adds `zygarde-mega` and `floette-mega`; the finished dex holds neither. |
| Roaming Gimmighoul | ordinary variety | Excluded: collected as coins, never caught. |
| Minior | 14 varieties (7 meteor + 7 core), none battle-only | Only the 7 core colours. Meteor/core is a battle state. |
| Scatterbug, Spewpa | 20 pattern forms each | One each; the pattern only shows on Vivillon. |
| Zygarde Power Construct, Greninja Battle Bond | varieties | Excluded: an ability, not a different Pokémon. |
| Pikachu caps and cosplay, Gigantamax, totems, starters | varieties/forms | Excluded by name. |
| Koraidon and Miraidon ride builds | forms with no sprite anywhere | Excluded: traversal states, not storable. |
| Eternal Flower Floette | ordinary variety | An **appendix** of Lumiose: stored after Mewtwo, not beside the other Floette. On by default: it plays the part of a legendary that can Mega Evolve. |

`pipeline/rules.json` holds the name-based exclusions, allowlists, per-game
availability, reducible sets and appendix. The rest is code in `catalog.py`.

## Per-game availability

`pokemon-form.version_group` records where a form *debuted*, not where it can be
obtained. `furfrou-kabuki` says `x-y`, and nothing says whether Z-A has all ten
trims. So per-game availability is never inferred from PokéAPI.

The test is whether a game's save can **hold** the form, not whether it can be
caught there. Transferring in through HOME counts, and so does breeding: Hisuian
Sneasel can't be caught in Scarlet/Violet, but it can be moved in and bred with
an Everstone, so it belongs in that dex.

Each game's own data answers this. Its personal table carries a present-in-game
flag per species and form, which HOME uses to decide what a game accepts.
[PKHeX](https://github.com/kwsch/PKHeX), the save editor by Kurt (kwsch) and
contributors, publishes these tables
(`PKHeX.Core/Resources/byte/personal/personal_*`, `IsPresentInGame` in
`PersonalInfo8LA`, `8SWSH`, `9SV`, `9ZA`). Every catalogue form was checked
against them (September 2026). Forms the game marks absent go
in `rules.json` `game_exclusions`:

| Game | Can't hold | Entries |
|---|---|---|
| Legends Arceus | Alolan Raichu, Alolan Geodude line, Galarian Ponyta/Rapidash, Galarian Mr. Mime, Bloodmoon Ursaluna | 9 |
| Legends Arceus | The non-Hisuian form of Growlithe, Arcanine, Voltorb, Electrode, Typhlosion, Samurott, Decidueye, Qwilfish, Lilligant, Sliggoo, Goodra, Avalugg, Zorua, Zoroark, Braviary; Red- and Blue-Striped Basculin | 16 |
| Sword/Shield | Every Hisuian form, White-Striped Basculin, Paldean Wooper and Tauros (all post-date it) | 25 |
| Brilliant Diamond/Shining Pearl | Every Alolan, Galarian, Hisuian and Paldean form; Origin Dialga and Palkia; ??? Arceus | 47 |
| Let's Go Pikachu/Eevee | Every Galarian, Hisuian and Paldean form of a Kanto species | 18 |
| FireRed/LeafGreen | Every Alolan, Galarian, Hisuian and Paldean form; Normal and Speed Deoxys | 46 |
| Ruby/Sapphire | Every Alolan, Galarian, Hisuian and Paldean form; Attack, Defense and Speed Deoxys | 47 |
| Emerald | The same regional forms; Normal, Attack and Defense Deoxys | 47 |
| Red/Blue/Yellow, Gold/Silver/Crystal | The same regional forms; in Gen II, Unown's ! and ? | 44, 46 |
| Diamond/Pearl, Platinum, HeartGold/SoulSilver | The same regional forms; Origin Dialga and Palkia; Fairy and ??? Arceus; Sandy and Trash Mothim; in Diamond/Pearl also Rotom's appliances, Origin Giratina and Sky Shaymin | |
| Black/White, Black 2/White 2 | As Platinum; in Black/White also the Therian forms, Black and White Kyurem and Resolute Keldeo | |
| X/Y, Omega Ruby/Alpha Sapphire | The same regional forms; Origin Dialga and Palkia; ??? Arceus; Sandy and Trash Mothim; 10% Zygarde; in X/Y also Hoopa Unbound | |
| Sun/Moon, Ultra Sun/Ultra Moon | Every Galarian, Hisuian and Paldean form; Origin Dialga and Palkia; ??? Arceus; Original Color Magearna; in Sun/Moon also Sandy and Trash Mothim, Dusk Lycanroc, Dusk Mane and Dawn Wings Necrozma | |
| Scarlet/Violet | Nothing | 0 |
| Legends Z-A | Nothing | 0 |

BDSP's table (`PersonalInfo8BDSP`) marks all 493 species present, so its
catalogue holds the Sinnoh dex and the whole National dex. The app shows one at
a time: Sinnoh by default, National behind a setting. The only forms it holds are
Unown, Deoxys, Burmy/Wormadam/Mothim, Shellos/Gastrodon, Rotom, Giratina,
Shaymin and Arceus (18 types, no ???).

Let's Go's table (`PersonalInfo7GG`) has no present flag. Its form counts give
Kanto's 151, Meltan and Melmetal, and all 18 Alolan forms (in-game trades, or
moved in from GO). HOME can't send anything into Let's Go. Partner Pikachu and
Eevee stay excluded everywhere: they can't be put in a box or moved to HOME.
Let's Go stores Pokémon in one sorted list rather than boxes, so its slots are
counted as 30-slot boxes like every other game.

FireRed/LeafGreen and Ruby/Sapphire hold all 386 species once the National
dex is unlocked, so they work like BDSP: the regional dex by default, National
behind the setting. Gen III personal tables carry no forms at all, so the forms
here come from the games themselves. Unown has all 28 letters (! and ? are Gen
III's own). Castform's weather forms exist only in battle. Deoxys takes the form
of the cartridge it is in: Normal in Ruby/Sapphire, Attack in FireRed, Defense
in LeafGreen, so one save holds one of them; FR/LG lists Attack with Defense as
its alternate form. Sprites began showing gender differences in Gen IV, so these
games have no female entries (`no_gender_differences` in `rules.json`).

The other mainline games, Generations I to VII, follow the same pattern: the
regional dex by default, National behind the setting, cut at each game's own
last species. Yellow and Crystal hold nothing their pair doesn't, so they share
its catalogue; Emerald and Platinum have their own (Emerald's Deoxys is Speed;
Platinum adds a dex and Rotom's, Giratina's and Shaymin's forms). Regional forms
are named as groups in `rules.json` `form_groups`, so a game older than a region
excludes `@alola` and so on. Generations I and II have no forms but Gen II's 26
Unown, no gender differences, and boxes of 20, which `GAMES` in
`web/src/catalog.ts` records as `box_size`.

Gen IV to VII personal tables (`PersonalInfo4`, `5BW`, `5B2W2`, `6XY`, `6AO`,
`7`) have no present flag, but each species' form count says which forms the
game knows. Those counts decide the exclusions above: Diamond/Pearl's Rotom,
Giratina and Shaymin have one form; Black/White's Therians, Kyurem and Keldeo
have one; X/Y's Zygarde and Hoopa have one; Sun/Moon's Lycanroc has two and
Necrozma one; Mothim has three only in Ultra Sun/Ultra Moon. Unown's 28 letters
are not counted in Gen IV's table, but the letter has been part of every Unown
since Gen III. A few forms the tables count can't be held: ??? Arceus (Gen IV
has no plate for it), Eternal Flower Floette (Gen VI and VII never gave it) and
Original Color Magearna (released only in Sword/Shield's era). Battle forms,
Megas and Primals are dropped as everywhere.

Three games hold forms found nowhere else. HeartGold/SoulSilver's table gives
Pichu two forms: Spiky-eared Pichu, which came only through the 2009 event
Pichu, so it waits behind **Event gifts**. Omega Ruby/Alpha Sapphire's gives
Pikachu seven: its Cosplay Pikachu and her five costumes. A save gets one Cosplay
Pikachu, so it takes one slot. Sun/Moon's gives Pikachu its six caps and Ultra
Sun/Ultra Moon's seven, all event gifts, as are Fancy and Poké Ball Vivillon
in Gen VI and VII.

None of these games has encounter tables in `encounters.json` yet, so their
slots have no how-to-get tags and no outside-help check has been run.

Legends Arceus keeps Alolan Vulpix/Ninetales and both Sneasels; it holds both
forms of each. The flags show a few things that are not exclusions: female
Pyroar, Frillish and Jellicent are gender, not form, and Alcremie's sweet sits
outside the form number, so all 63 stay.

`game_forms` is the other direction, a per-dex allowlist from a finished dex.
There is one entry: **Z-A has 3 Vivillon patterns** (Meadow, Marine, Garden),
not 20. Z-A's data marks all 20 as present, but a finished dex confirms only
these 3 can be kept, so the flag is not the whole story for cosmetic sets.

### Pokémon HOME

HOME has no personal table of its own: it holds whatever a connected game can
send it, from Bank (Generations I to VII) and every Switch game. So its
catalogue is the whole National dex, 1025 species, with every form those games
store, and it is the only dex, so there is no National setting to swap. What
it can't hold comes from how PKHeX converts a Pokémon into and out of HOME's
format (`PKH`) and what it refuses to trade (`TradeRestrictions.IsUntradable`):

| Can't hold | Why |
|---|---|
| Arceus's and Silvally's 17 other types, and ??? Arceus | `PKH.ConvertFromPKM` sets their form to 0: HOME stores them as Normal |
| Black and White Kyurem, Dusk Mane and Dawn Wings Necrozma, Ice and Shadow Rider Calyrex | Fused forms can't be traded or deposited; they are split first |
| Eternamax Eternatus | Reverts to its normal form when caught, so no save holds it |
| Spiky-eared Pichu, Cosplay Pikachu, Partner Pikachu and Eevee, ride-form Koraidon and Miraidon | Untradable, and already excluded everywhere |
| Roaming Gimmighoul | Pokémon GO only |

Two sets the global exclusions drop are kept for HOME (`game_inclusions` in
`rules.json`): Pikachu's eight caps, event gifts in Sun/Moon and Sword/Shield
that move up through Bank and HOME, and Eternal Flower Floette, which Legends
Z-A can deposit. The caps were only ever event gifts, so they are tagged
(`gifts` in `rules.json`) and wait behind the **Event gifts** setting; Floette
is part of Z-A's story, so it takes a slot by default. In HOME the Floette sits beside the other Floette rather than
after the dex. Everything else (Furfrou's trims, Vivillon's 20 patterns,
Alcremie's 63) is stored as-is. HOME evolves nothing, so its evolution lines
show each edge's current method.

### Outside help

Holding a form is not the same as getting it. `outside_help` in `rules.json`
tags the forms a game holds but can't get by itself: moved in through HOME,
from an event, or bred from a parent that was. They stay in the catalogue
behind the **Requires another game** setting. The list comes from each game's
encounter tables as PKHeX reads them (wild, raid, gift, static and trade
encounters; not distributions or event raids), extended through its
evolution table (`evos_*`) and breeding, which keeps the mother's form.
Forms that change in the game (Rotom's catalogue, Silvally's memories,
Arceus's plates, Ogerpon's masks) never need help. An in-game trade and a
version exclusive count as the game's own.

| Game | Needs outside help |
|---|---|
| Scarlet/Violet | Alolan Raichu; Galarian Weezing; every Hisuian form but Growlithe, Arcanine and Qwilfish (Growlithe is a Kitakami gift, Qwilfish is caught wild); Sneasler, Wyrdeer and Ursaluna (Bloodmoon is a gift); 19 of 20 Vivillon patterns (wild Vivillon are Fancy, so Fancy is the one Vivillon kept when the set is dialled down); Walking Wake and Iron Leaves (event raids) |
| Sword/Shield | West Sea Shellos and Gastrodon; Zarude |
| Legends Arceus | Nothing |

Sword/Shield's Kanto Ponyta, Farfetch'd, Corsola and Darumaka are Isle of
Armor trades for the Galarian form, so they count. BDSP, Let's Go, the Gen III
games and Z-A haven't been checked this way yet.

Scarlet/Violet's personal table also marks three evolutions present that no
dex of the game numbers: Perrserker, Sneasler and Wyrdeer (`undexed` in
`rules.json`). They go after the last of their family in each dex that has one,
behind the **Unnumbered evolutions** setting. Ursaluna's Kitakami number
belongs to its Bloodmoon form, so it keeps its slot.

Outside their own region's game, the evolutions a region added to older
species carry its name as a form label, the way their regional pre-evolutions
do: Perrserker (Galarian), Sneasler and Ursaluna (Hisuian), Clodsire (Paldean)
(`regional_evolutions` in `rules.json`). The lists are Bulbapedia's: the six
Galarian and three Hisuian/Paldean regional-form evolutions on its Regional
form page, and the Hisuian newcomers that evolve from older species (Wyrdeer,
Kleavor, Ursaluna, Basculegion) on its Legends: Arceus page.

The table marks 66 legendaries and mythicals the same way. With no family in
any dex, they go after the last numbered slot of Blueberry, in national order
(`undexed_legendaries` in `rules.json`), behind the **Unnumbered legendaries**
setting. Their forms follow the table too: Eternamax Eternatus and ??? Arceus
aren't held. The game's static encounters give 26 of them (Snacksworth's
legendaries, Kubfu and Meloetta; no raid or wild slot has one) and Kubfu
evolves into both Urshifu with the scrolls, so those 27 and their form changes
are the game's own, and the only ones the setting adds. The Galarian birds and
every other one need outside help, so a player wouldn't box them in this dex;
the catalogue leaves them out even with **Requires another game** on.

### How to get it

The details panel says how a game gives a form: Wild, Raid, Gift, Trade,
Evolve, Breed, Form change, or Another game. The first four come from each
game's encounter tables as PKHeX reads them (`encounters.json` in the
pipeline, read at PKHeX commit 542111f): wild slots and fixed overworld
encounters are Wild; the game's own Tera raids, Max Raid dens and Dynamax
Adventures are Raid; gifts, gift eggs and revived fossils are Gift; in-game
trades are Trade. Event distributions, event raids and outbreaks, GO, and the
Gen III statics behind event tickets are left out. So are Brilliant Diamond /
Shining Pearl's Mew, Jirachi, Darkrai, Shaymin and Arceus, which need save data
from Let's Go, Sword/Shield or Legends Arceus.

A form with none of those gets Evolve if a form the game gives evolves into it
(Z-A's Marine Vivillon, only from the gift Spewpa), then Breed if the game has
eggs and a form it gives descends from this one (the Gen III babies), then Form
change if the species switches forms in the game (`form_changes` in
`rules.json`) and the game gives a sibling (Rotom's appliances, Furfrou's
trims). Forms tagged `outside_help` say Another game. Everything else says
nothing: in Brilliant Diamond / Shining Pearl, Let's Go and the Gen III games
most of those are traded in from another game, but the outside-help check
hasn't been run there. HOME gives nothing by itself, so it has no labels.

Raid Alcremie count as Strawberry Sweet only, as PKHeX has it for Sword/Shield;
the other sweets are Evolve from Milcery. Scatterbug and Spewpa are one form
whatever their pattern, so a Vivillon pattern the game gives only through them
is Evolve.

## Sprites

PokéAPI's records link official artwork and HOME renders only for varieties.
Cosmetic forms (the Furfrou trims, the Alcremie sweets) link only a 96px pixel
sprite, but the PokeAPI/sprites repo holds artwork for 177 of those 178 forms
under the pixel sprite's file name (`other/official-artwork/669-yellow.png`).
Arceus's ??? type is the exception and takes its HOME render. Those form
artworks are cropped to the edges where the species' own has a margin, so each is
scaled and placed to match the figure in its species' artwork. PokéAPI has no
female official artwork at any path. Each entry takes the first available of:
override, the form's artwork, female HOME render, official artwork, HOME render,
pixel sprite.

Therian Enamorus lists its default sprite as a female sprite too, which split
her into ♂ and ♀ slots. She is female-only, so an identical female sprite does
not count as a gender difference.

Four entries are overridden with Sugimori artwork from the Bulbagarden Archives:
Pyroar, Frillish and Jellicent (female forms that drew the male picture) and
female Unfezant. Of the 93 gender-flagged female entries across the catalogues,
Unfezant is the only one with artwork of its own. The rest have none anywhere,
so they take the female HOME render, and their male takes the HOME render too
so the pair is drawn in one style and the difference is visible. Every variety
that differs by sex has both HOME renders (checked 2026-10-03); Mega Venusaur
alone lacks a female one, and Megas are not stored.

### What tells the sexes apart

`pipeline/gender_differences.json` holds a short phrase for each sex of every
species that looks different by sex, keyed by form (Hisuian Sneasel has its own
difference from Johtonian Sneasel), or by the form name without `-male`/`-female`
where the sexes are forms (Meowstic, Pyroar). Each phrase is Bulbapedia's
description (its list of Pokémon with gender differences and the species pages),
reached through a web search because the site itself is blocked from the build
environment, then checked by laying the male and female HOME renders side by side
with their differing pixels marked.

Five differences are on the back: Torchic's speck, Bidoof's tail tufts, Buizel's
and Floatzel's spots, and Quagsire's fin. Bulbapedia's list shows these with the
HOME back views, so the panel does too, cropped (`crop`, in the 512px original)
where the difference is small. Bulbapedia and Bulbagarden Archives answer scripts
with a Cloudflare challenge, so the pages were read, and the files are fetched,
through the Internet Archive's copies (checked 2026-10-05).

### Forms that look alike from the front

`pipeline/form_differences.json` covers the forms whose front renders are the
same picture, found by comparing every form's render with its species' first:

- Sinistea/Polteageist (Phony, Antique) and Poltchageist/Sinistcha (Counterfeit
  or Unremarkable, Artisan or Masterpiece). Bulbapedia: the rarer form has a
  stamp of authenticity on the underside of its base. Upstream's
  `854-antique.png` is pixel-identical to `854.png`, so the panel shows the HOME
  back views, cropped to the base.
- Pumpkaboo and Gourgeist. Bulbapedia: the sizes differ only in size. Each shows
  its height from Bulbapedia's infobox and is drawn to scale beside the tallest.
- Mothim. Bulbapedia: no visible difference; each form is the Burmy cloak it
  evolved from, which is what the panel says.

Every other species' forms already differ in the box sprite. Comparing them also
showed upstream's `201-f.png` artwork is a copy of Unown A's, so Unown F uses its
HOME render.

Every picture has a shiny counterpart in the sprites repo, in a `shiny/` folder
beside its kind under the same name (`other/official-artwork/shiny/669-yellow.png`,
`other/home/shiny/female/3.png`); all 1,430 were present when checked on
2026-09-30. The four Bulbagarden overrides have no reachable shiny artwork, so
their shiny slots take the shiny female HOME render.

### Never shiny

Some forms have no legal shiny at all in what a game's save can hold
(`never_shiny.json` in the pipeline, tagged `never_shiny` on the entry). In
shiny mode they keep their usual picture and the details panel says Never shiny.
The list is PKHeX's answer, not ours: for every species and form each game's
personal table holds, its encounter search (commit 542111f, the same as
`encounters.json`) lists every way a Pokémon of that form could have come to be
in that game's format, through evolving, hatching, form changes, event gifts,
GO, Pal Park, Poké Transporter, Bank or HOME. A form is never shiny when every
one of those is shiny-locked. A shiny-locked form a species changes into freely
(Arceus's plates) shares the shininess of the forms it
changes from, as PKHeX's form-change table says. HOME holds what any game that
sends to it holds, so its list is what no Gen 7 or Switch game can hold shiny.

PKHeX fills some gifts no card was ever dumped of with stand-ins titled
"Simulated", whose shiny setting is a placeholder. They are not counted, which
only matters for Partner Cap Pikachu: no real Partner Cap card was shiny.

What it found: an older save holds less, so Arceus is never shiny before
Generation VI, while Brilliant Diamond / Shining Pearl give their mythicals
unlocked. Scarlet / Violet's 33 include the Loyal Three, Ogerpon, Pecharunt,
Terapagos, Bloodmoon Ursaluna and every Paradox legendary from raids, but not
Koraidon, Miraidon or the Treasures of Ruin, which had shiny gifts. HOME's 41
include Pikachu's caps, Victini, Hoopa, Magearna, Marshadow, Zarude and Eternal
Floette. The check was run with a small program against PKHeX.Core; it is not
in this repository.

## Names

Display names come from PokéAPI's English name lists, not from slugs: a slug
can't hold "Flabébé", "Mr. Mime" or "Farfetch’d". Form labels drop the trailing
"Form"/"Forme". Paldean Tauros's bracket becomes a comma ("Paldean, Aqua Breed")
so it doesn't nest inside the display name's own brackets. Five forms have no
English name upstream and fall back to their slug.

Where a game also has an Alolan, Galarian, Hisuian or Paldean form of a species,
the original form is labelled with the region it was introduced in ("Meowth
(Kanto)", "Wooper (Johto, ♂)"), so no form of the species is left unlabelled.
The region comes from the national dex number. In a game with no regional
sibling the original stays unlabelled. On screen the gender symbol follows the
rest of the label without a comma ("Hisuian ♀"), since its colour already sets
it apart.

## Evolution lines

- **A chain is not a line.** Paldean Wooper shares a chain with Quagsire, but
  its line is Wooper → Clodsire. An edge gated by `required_pokemon_form` or
  `evolved_pokemon_form` belongs to that form. An ungated edge belongs to every
  form no sibling edge names.
- **Burmy is shaped like Wooper and means the opposite.** Upstream gates its
  three steps to Wormadam by cloak and leaves the step to Mothim ungated, yet
  every cloak can become Mothim, which keeps the cloak. The shape can't tell
  the two apart, so `shared_evolutions` in `rules.json` names the exception;
  it is the only family among the 21 with this shape that needs it.
- **Pikachu is written both ways.** Pichu's step produces an ungated Pikachu,
  while Raichu's steps are gated to the form `pikachu`. A gate naming the
  species' own base form is treated as no gate, or the walk from Pichu stops at
  Pikachu.
- **An edge has a row per era**, not in chronological order. A game's own
  version groups win; otherwise the row marked `is_default`. All 529 edges have
  a default row.
- **Each older game falls back to its generation's other rows** (Platinum to
  Diamond/Pearl, Ultra Sun/Ultra Moon to Sun/Moon and so on), like Gen III.
- **BDSP has no rows of its own** upstream. It takes Diamond/Pearl's, so
  Leafeon, Glaceon, Magnezone and Probopass evolve by location there.
- **Gen III methods are split across its games** upstream (Feebas's Beauty
  evolution sits only on Ruby/Sapphire and Emerald), so FireRed/LeafGreen and
  Ruby/Sapphire fall back to each other's rows.
- **Legends Arceus has no trading**, and PokéAPI has no Hisui row for any of the
  28 trade evolutions. There, a trade becomes "Use <held item>", or "Use a
  Linking Cord" when nothing was held.

## Validation: Legends Z-A

Checked against a finished Z-A dex in Pokémon HOME.

| Dex | Computed | Real boxes |
|---|---|---|
| Lumiose | 299 | 298, plus Eternal Flower Floette after Mewtwo |
| Hyperspace | 163 | 163 (header reads "Hyperspace 6 – 13") |

Slot by slot: Lumiose box 7, all 30 slots (female Venusaur at 11, Galarian
Stunfisk at 19, Furfrou 20–29, Inkay at 30); Lumiose box 3 rows 3–4; Lumiose box
10; Hyperspace boxes 2 and 6. Every slot checked matched. Totals alone would not
have been enough: at one point an over-counted Spiky-eared Pichu and a
miscounted Zygarde cancelled out into the right total with both rules wrong.

A purple/gold mark on some sprites in HOME means the Pokémon was used in
*Pokémon Champions*. It has no bearing on layout.

These landmarks are pinned in `web/src/layout.test.ts`.

## Open questions

- **Scarlet/Violet, Sword/Shield, Legends Arceus, BDSP, Let's Go,
  FireRed/LeafGreen and Ruby/Sapphire are unverified.** No finished dex has been checked against them yet. Their forms
  follow each game's data, not a real box.
- **Noble forms.** Legends Arceus flags Lord and Lady forms (Arcanine,
  Electrode, Lilligant, Avalugg, Kleavor) as present, but they can't be caught
  or kept. PokéAPI lists none of them, so they never reach a catalogue.
- **Rule-1 legendaries with permanent forms.** Urshifu's styles are permanent
  and Ogerpon has four masks. If either should take several slots by default,
  the Sword/Shield and Scarlet/Violet totals change.
- **Untested by Z-A:** Minior's 7 colours, Alcremie's 63 forms and the
  Gigantamax exclusion.
- **PC capacity.** Scarlet/Violet needs 41 boxes and Sword/Shield 36 here. If
  that exceeds the in-game PC, the dex only fits in HOME. The National dex
  outgrows the PC in Diamond/Pearl, Platinum and HeartGold/SoulSilver (21 boxes
  of 18), Black/White and Black 2/White 2 (27 of 24) and Sun/Moon and Ultra
  Sun/Ultra Moon (34 and 35 of 32). Gold/Silver/Crystal's fills all 14.
- **Generations I to VII are unverified** too, and have no how-to-get tags.
