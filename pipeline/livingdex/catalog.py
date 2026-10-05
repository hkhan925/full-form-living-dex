"""Build a game's catalogue: every entry it could put in a box, in box order.

A catalogue holds candidates, not positions. Which candidates take a slot is a
player's setting, so each entry carries the tags a setting acts on and the web
app numbers them (web/src/layout.ts). An entry absent here can never be switched
on, so the catalogue includes entries the defaults leave out; facts still
exclude (a Mega cannot be stored, Z-A has 3 of Vivillon's 20 patterns).
"""

import json

from . import rules, sprites
from .names import display_name, form_label, is_regional, origin_region, species_name
from .pokeapi import get

GAMES = {
    "sword-shield": ["galar", "isle-of-armor", "crown-tundra"],
    "scarlet-violet": ["paldea", "kitakami", "blueberry"],
    "legends-za": ["lumiose-city", "hyperspace"],
    "legends-arceus": ["hisui"],
    "brilliant-diamond-shining-pearl": ["original-sinnoh", "national"],
    "lets-go": ["letsgo-kanto"],
    "ultra-sun-ultra-moon": ["updated-alola", "national"],
    "sun-moon": ["original-alola", "national"],
    "omega-ruby-alpha-sapphire": ["updated-hoenn", "national"],
    "x-y": ["kalos-central", "kalos-coastal", "kalos-mountain", "national"],
    "black-2-white-2": ["updated-unova", "national"],
    "black-white": ["original-unova", "national"],
    "heartgold-soulsilver": ["updated-johto", "national"],
    "platinum": ["extended-sinnoh", "national"],
    "diamond-pearl": ["original-sinnoh", "national"],
    "emerald": ["hoenn", "national"],
    "firered-leafgreen": ["kanto", "national"],
    "ruby-sapphire": ["hoenn", "national"],
    "gold-silver-crystal": ["original-johto", "national"],
    # Kanto is the whole of Gen I's National dex.
    "red-blue-yellow": ["kanto"],
    "home": ["national"],
}

# A game's National dex stops at its own last species; PokéAPI's runs to the newest.
DEX_END = {
    ("brilliant-diamond-shining-pearl", "national"): 493,
    ("ultra-sun-ultra-moon", "national"): 807,
    ("sun-moon", "national"): 802,
    ("omega-ruby-alpha-sapphire", "national"): 721,
    ("x-y", "national"): 721,
    ("black-2-white-2", "national"): 649,
    ("black-white", "national"): 649,
    ("heartgold-soulsilver", "national"): 493,
    ("platinum", "national"): 493,
    ("diamond-pearl", "national"): 493,
    ("emerald", "national"): 386,
    ("firered-leafgreen", "national"): 386,
    ("ruby-sapphire", "national"): 386,
    ("gold-silver-crystal", "national"): 251,
}

# A dex that replaces the game's other dexes rather than following them, so it
# repeats nothing. Which one a player sees is a setting. In a game with no other
# dex (HOME) it is just the dex.
NATIONAL_DEXES = {"national"}


def _replaces_others(game, dex):
    return dex in NATIONAL_DEXES and len(GAMES[game]) > 1


DEX_LABELS = {
    "galar": "Galar",
    "isle-of-armor": "Isle of Armor",
    "crown-tundra": "Crown Tundra",
    "paldea": "Paldea",
    "kitakami": "Kitakami",
    "blueberry": "Blueberry",
    "lumiose-city": "Lumiose",
    "hyperspace": "Hyperspace",
    "hisui": "Hisui",
    "original-sinnoh": "Sinnoh",
    "national": "National",
    "letsgo-kanto": "Kanto",
    "kanto": "Kanto",
    "hoenn": "Hoenn",
    "original-johto": "Johto",
    "updated-johto": "Johto",
    "extended-sinnoh": "Sinnoh",
    "original-unova": "Unova",
    "updated-unova": "Unova",
    "kalos-central": "Central Kalos",
    "kalos-coastal": "Coastal Kalos",
    "kalos-mountain": "Mountain Kalos",
    "updated-hoenn": "Hoenn",
    "original-alola": "Alola",
    "updated-alola": "Alola",
}


def expand_species(species, dex, game):
    """Every box entry one dex number could contribute, in box order.

    Each entry carries its upstream sprite URL under "_source".
    """
    sp = get(f"pokemon-species/{species}")
    legendary = sp["is_legendary"] or sp["is_mythical"]
    varieties = [v["pokemon"]["name"] for v in sp["varieties"]]
    default = next(v["pokemon"]["name"] for v in sp["varieties"] if v["is_default"])

    included = lambda name: rules.game_includes(game, name)  # noqa: E731
    kept = [v for v in varieties if rules.variety_allowed(v) or included(v)]
    # An appendix variety is kept only in the dex it is stored after.
    appendix = rules.appendix_varieties(dex)
    kept = [
        v for v in kept if v not in rules.all_appendix_varieties() or v in appendix or included(v)
    ]
    allow = rules.variety_allowlist(species)
    if allow is not None:
        kept = [v for v in kept if v in allow]
    # The default first, so a legendary's single slot is its canonical form.
    if legendary and default in kept:
        kept = [default] + [v for v in kept if v != default]

    # Meowstic, Indeedee, Basculegion and Oinkologne are gendered by variety
    # and also set the gender flag; multiplying them would double-count.
    gender_is_variety = any(v.endswith(("-male", "-female")) for v in varieties)
    game_forms = rules.game_form_allowlist(dex, species)

    entries = []
    for variety in kept:
        vj = get(f"pokemon/{variety}")
        forms = [f["name"] for f in vj["forms"]]
        if rules.collapses_to_default(species):
            forms = forms[:1]

        pairs = []
        for form in forms:
            fj = get(f"pokemon-form/{form}")
            allowed = rules.form_allowed(form) or included(form)
            if fj["is_battle_only"] or fj["is_mega"] or not allowed:
                continue
            if rules.game_excludes(game, form):
                continue
            if game_forms is not None and form not in game_forms:
                continue
            pairs.append((form, fj))
        # The first surviving form is the one the variety's artwork depicts. It
        # is not always index 0: Xerneas's first form is battle-only.
        if pairs:
            pairs[0] = (pairs[0][0], None)

        # Gender is per variety: Raichu has a female sprite, Alolan Raichu not.
        # Therian Enamorus lists its default sprite as the female one; it has no male.
        female = vj["sprites"].get("front_female")
        split = (
            female
            and female != vj["sprites"].get("front_default")
            and not gender_is_variety
            and rules.shows_gender(game)
        )
        genders = ["M", "F"] if split else [None]
        for form, fj in pairs:
            for gender in genders:
                source = sprites.resolve(species, form, gender, vj, fj)
                # Nothing depicts it, so it is not a storable appearance
                # (Koraidon's and Miraidon's ride builds).
                if source is None:
                    continue
                entries.append(
                    {
                        "species": species,
                        "variety": variety,
                        "form": form,
                        "gender": gender,
                        "_source": source,
                    }
                )

    # The original form is named for its region only beside a regional one.
    labels = [form_label(species, e["form"]) for e in entries]
    origin = origin_region(species) if any(map(is_regional, labels)) else None
    for e, label in zip(entries, labels, strict=True):
        e["origin"] = rules.regional_evolution(game, e["form"]) or (
            origin if label is None else None
        )

    reducible = rules.reducible_set(species)
    reduced = set((reducible or {}).get("reduced", ()))
    for i, (e, label) in enumerate(zip(entries, labels, strict=True)):
        # Catchable once per save, so the other forms cannot carry your own OT.
        # A regional variant is caught on its own (Galarian Articuno).
        e["legendary_alt"] = legendary and i > 0 and not is_regional(label)
        e["appendix"] = e["variety"] in appendix
        e["outside"] = rules.needs_outside_help(game, e["form"])
        e["gift"] = rules.is_gift(game, e["form"])
        e["never_shiny"] = rules.never_shiny(game, e["form"])
    # The one form a set keeps at its lowest level is one the game can get itself.
    first = next((i for i, e in enumerate(entries) if not e["outside"]), 0)
    if reducible:
        for i, e in enumerate(entries):
            e["reducible"] = species
            # 0 survives every level, 1 survives "reduced", 2 needs "all".
            e["reduce_rank"] = 0 if i == first else 1 if e["form"] in reduced else 2
    return entries


def entry_id(form, gender, dex=None):
    """What an entry is, stable across settings and rebuilds: its form, its sex
    where that is a flag, and the dex for a species repeated in a later one. A
    national section's entries share ids with the regional ones they replace."""
    return form + (f":{gender.lower()}" if gender else "") + (f"@{dex}" if dex else "")


def _entry(raw, dex_no, repeat, undexed=False, dex=None, undexed_legendary=False):
    """The published shape of an entry. Tags are written only when set."""
    out = {
        "id": entry_id(raw["form"], raw["gender"], dex if repeat else None),
        "species": raw["species"],
        "form": raw["form"],
        "gender": raw["gender"],
        "species_name": species_name(raw["species"]),
        "display_name": display_name(raw["species"], raw["form"], raw["gender"], raw["origin"]),
        "sprite": sprites.local_path(raw["_source"]),
        # A form that is never shiny shows its usual picture in shiny mode.
        "shiny": (sprites.local_path if raw["never_shiny"] else sprites.shiny_path)(raw["_source"]),
        "dex_no": dex_no,
    }
    for tag in ("legendary_alt", "appendix", "outside", "gift", "never_shiny"):
        if raw[tag]:
            out[tag] = True
    if repeat:
        out["repeat"] = True
    if undexed:
        out["undexed"] = True
    if undexed_legendary:
        out["undexed_legendary"] = True
    if "reducible" in raw:
        out["reducible"] = raw["reducible"]
        out["reduce_rank"] = raw["reduce_rank"]
    return out


def _look(entry, note, back, crop, sources):
    look = {"id": entry["id"], "note": note}
    if back:
        url = sprites.archived(back, crop)
        look["picture"] = sprites.local_path(url)
        sources[look["picture"]] = url
    return look


def _pair_sexes(entries, sources):
    """Give each of a species' two looks by sex both looks, male first, with what
    tells them apart. A pair always sits together in one section."""
    pairs = {}
    for e in entries:
        sex = rules.sex_of(e["form"], e["gender"])
        if sex:
            pairs.setdefault((sex[1], e.get("repeat", False)), {})[sex[0]] = e
    for (key, _), pair in pairs.items():
        notes = rules.gender_difference(key)
        back = notes.get("back", {})
        sexes = [_look(pair[s], notes[s], back.get(s), back.get("crop"), sources) for s in "MF"]
        for e in pair.values():
            e["sexes"] = sexes


def _list_forms(entries, sources):
    """Give each form of a species whose forms look alike from the front every
    such form, in form_differences.json's order, with what tells them apart."""
    by_form = {(e["form"], e.get("repeat", False)): e for e in entries}
    for forms in rules.form_differences().values():
        tallest = max(f.get("height", 0) for f in forms.values())
        for repeat in (False, True):
            present = [(by_form.get((form, repeat)), f) for form, f in forms.items()]
            present = [(e, f) for e, f in present if e]
            if len(present) < 2:
                continue
            looks = []
            for e, f in present:
                look = _look(e, f["note"], f.get("back"), f.get("crop"), sources)
                if "height" in f:
                    look["scale"] = round(f["height"] / tallest, 3)
                looks.append(look)
            for e, _ in present:
                e["forms"] = looks


def _family(species):
    return get(f"pokemon-species/{species}")["evolution_chain"]["url"]


def _undexed_after(game, slots):
    """{species in the dex: the unnumbered species that follow it}. Each goes
    after the last of its evolution family the dex numbers (Sneasler after
    Weavile), and nowhere if the dex has none of its family."""
    last = {_family(s): s for s in slots}
    after = {}
    for species in rules.undexed_species(game):
        anchor = last.get(_family(species))
        if anchor:
            after.setdefault(anchor, []).append(species)
    return after


def build_catalog(game):
    """(catalogue, {local sprite path: upstream URL}) for one game, shiny copies
    included."""
    sections, sources, seen = [], {}, set()
    for dex in GAMES[game]:
        numbered, appendix = [], []
        end = DEX_END.get((game, dex))
        dex_entries = sorted(
            (
                e
                for e in get(f"pokedex/{dex}")["pokemon_entries"]
                if end is None or e["entry_number"] <= end
            ),
            key=lambda e: e["entry_number"],
        )
        after = _undexed_after(game, [e["pokemon_species"]["name"] for e in dex_entries])
        for slot in dex_entries:
            species = slot["pokemon_species"]["name"]
            batch = [
                (species, slot["entry_number"], raw) for raw in expand_species(species, dex, game)
            ]
            batch += [
                (extra, None, raw)
                for extra in after.get(species, ())
                for raw in expand_species(extra, dex, game)
            ]
            for name, dex_no, raw in batch:
                repeat = name in seen and not _replaces_others(game, dex)
                entry = _entry(raw, dex_no, repeat, undexed=dex_no is None, dex=dex)
                sources[entry["sprite"]] = raw["_source"]
                if not raw["never_shiny"]:
                    sources[entry["shiny"]] = sprites.shiny(raw["_source"])
                # Appendix entries go after the whole numbered sequence.
                (appendix if raw["appendix"] else numbered).append(entry)
        # Legendaries no dex places at all follow the game's last numbered slot,
        # only those the game gives itself (Snacksworth's, not Regidrago via HOME).
        late = []
        if dex == GAMES[game][-1]:
            for species in rules.undexed_legendaries(game):
                for raw in expand_species(species, dex, game):
                    if raw["outside"]:
                        continue
                    entry = _entry(raw, None, False, undexed_legendary=True)
                    sources[entry["sprite"]] = raw["_source"]
                    if not raw["never_shiny"]:
                        sources[entry["shiny"]] = sprites.shiny(raw["_source"])
                    late.append(entry)
        entries = numbered + appendix + late
        _pair_sexes(entries, sources)
        _list_forms(entries, sources)
        section = {"dex": dex, "label": DEX_LABELS[dex], "entries": entries}
        if _replaces_others(game, dex):
            section["national"] = True
        else:
            seen.update(e["species"] for e in entries)
        sections.append(section)

    present = {e["reducible"] for s in sections for e in s["entries"] if "reducible" in e}
    reducible = {species: rules.reducible_set(species)["levels"] for species in sorted(present)}
    return {"game": game, "reducible": reducible, "sections": sections}, sources


def dumps(catalog):
    """JSON with one entry per line, so a rule change reads as a small diff."""
    line = lambda value: json.dumps(value, ensure_ascii=False)  # noqa: E731
    sections = []
    for s in catalog["sections"]:
        entries = ",\n".join("        " + line(e) for e in s["entries"])
        national = ', "national": true' if s.get("national") else ""
        sections.append(
            f'    {{"dex": {line(s["dex"])}, "label": {line(s["label"])}{national}, "entries": [\n'
            f"{entries}\n    ]}}"
        )
    return (
        f'{{\n  "game": {line(catalog["game"])},\n'
        f'  "reducible": {line(catalog["reducible"])},\n'
        f'  "sections": [\n' + ",\n".join(sections) + "\n  ]\n}\n"
    )
