"""Expand a dex number into every box entry it could contribute.

One dex number can become anything from one entry to 63. The rules here were
derived from PokeAPI and then corrected against a physically completed Legends
Z-A dex; see docs/FINDINGS.md for what each correction cost.

This produces *candidates*, not a final list. Anything a setting can switch on
has to be present and tagged, because nothing absent from the catalogue can ever
be turned back on. Choosing among them is livingdex.selection's job. Facts stay
out regardless: a Mega cannot sit in a box, Roaming Gimmighoul cannot be caught,
and Z-A simply does not contain 17 of Vivillon's patterns.
"""

import re

from . import overrides, rules, sprites
from .pokeapi import get

GENDER_SYMBOL = {"M": "♂", "F": "♀"}


def _english(items):
    """The English name out of one of PokeAPI's localised name lists."""
    for item in items or []:
        if item.get("language", {}).get("name") == "en":
            return item["name"]
    return None


def _from_slug(species, form_slug):
    """What a name looks like when only the slug is left to build it from.

    A slug is the English name lowercased with its punctuation dropped and its
    spaces hyphenated, so this recovers the shape but not the spelling. It is
    the fallback, not the method: five of the forms in the catalogues carry no
    English name at all, and they still need something to be called.
    """
    if form_slug == species:
        return None
    suffix = (form_slug[len(species):].strip("-")
              if form_slug.startswith(species) else form_slug)
    return suffix.replace("-", " ").title() if suffix else None


def species_name(species):
    """What the species is actually called: 'Flabébé', not 'Flabebe'."""
    return (_english(get(f"pokemon-species/{species}").get("names"))
            or species.replace("-", " ").title())


def form_label(species, form_slug):
    """What distinguishes a form from its siblings, on its own.

    "Galarian", not "Galarian Farfetch'd": the species is already named beside
    this, so the whole name would say it twice. PokeAPI writes most of these as
    "<something> Form", and that word is carrying nothing here either.
    """
    if form_slug == species:
        return None
    name = _english(get(f"pokemon-form/{form_slug}").get("form_names"))
    if not name:
        return _from_slug(species, form_slug)
    # "Form" and "Forme" always trail, either at the end or before a bracket.
    name = re.sub(r"\s+Forme?(?=\s*\(|$)", "", name)
    # Paldean Tauros is the only form written with a bracket of its own, and
    # nesting it inside the one around the whole label reads as a mistake. The
    # label already separates its parts with commas, so this becomes one more.
    return re.sub(r"\s*\((.*)\)$", r", \1", name)


def display_name(species, form_slug, gender):
    """Human-readable label. 'squawkabilly-blue-plumage' is not an answer
    someone can read off a screen; 'Squawkabilly (Blue Plumage)' is."""
    base = species_name(species)

    parts = []
    label = form_label(species, form_slug)
    if label:
        parts.append(label)
    # Nidoran carries its gender in its own name, so the species that most
    # needs a symbol is the one that must not be given a second one.
    if gender and not base.endswith(tuple(GENDER_SYMBOL.values())):
        parts.append(GENDER_SYMBOL[gender])
    return f"{base} ({', '.join(parts)})" if parts else base


def _entry(species, variety, form_slug, gender, variety_json, form_json):
    # Consulted first, because for these eight the PokeAPI chain does not fail -
    # it succeeds on the wrong picture, which no reordering of it can fix.
    url, tier = (overrides.lookup(species, form_slug, gender)
                 or sprites.resolve(variety_json, form_json, gender))
    if url is None:
        # No artwork anywhere means this is not a distinct storable appearance -
        # Koraidon's and Miraidon's ride builds are traversal states of the one
        # Pokemon, which is why nothing ever drew them. A box cannot hold them
        # and the UI could not show them, so they are not candidates.
        return None
    return {
        "species": species,
        "variety": variety,
        "form": form_slug,
        "gender": gender,
        # Carried separately as well as inside the display name: the inspector
        # heads its panel with the species alone, and parsing it back out of a
        # label that may or may not have a form in brackets is not a way to get
        # it.
        "species_name": species_name(species),
        "display_name": display_name(species, form_slug, gender),
        "sprite_url": url,
        "sprite_tier": tier,
        # Selection tags, filled in by expand_species once the block is known.
        "legendary_alt": False,
        "appendix": False,
        "reducible": None,
        "reduce_rank": 0,
    }


def _genders_are_varieties(variety_names):
    """Meowstic, Indeedee, Basculegion and Oinkologne express gender AS separate
    varieties while also setting the species gender flag. Multiplying those
    would produce four entries where the game has two."""
    return any(n.endswith("-male") or n.endswith("-female") for n in variety_names)


def expand_species(species_name, dex_name):
    """Return the ordered box entries for one dex number."""
    sp = get(f"pokemon-species/{species_name}")
    legendary = sp["is_legendary"] or sp["is_mythical"]
    default_variety = next(
        v["pokemon"]["name"] for v in sp["varieties"] if v["is_default"])

    variety_names = [v["pokemon"]["name"] for v in sp["varieties"]]
    kept = [n for n in variety_names if rules.variety_allowed(n)]

    # Appendix varieties are storable but not blanket-excluded any more, so they
    # must be kept out of the dexes where they cannot actually be obtained.
    here = set(rules.appendix_varieties(dex_name))
    everywhere = rules.all_appendix_varieties()
    kept = [n for n in kept if n not in everywhere or n in here]

    # The canonical entry has to come first so that keeping only the first entry
    # of a legendary reproduces the one-slot default exactly.
    if legendary and default_variety in kept:
        kept = [default_variety] + [n for n in kept if n != default_variety]

    allow = rules.variety_allowlist(species_name)
    if allow is not None:
        kept = [n for n in kept if n in allow]

    gender_is_variety = _genders_are_varieties(variety_names)
    game_forms = rules.game_form_allowlist(dex_name, species_name)
    collapse = rules.collapses_to_default(species_name)

    entries = []
    for vname in kept:
        vj = get(f"pokemon/{vname}")

        form_names = [f["name"] for f in vj["forms"]]
        if collapse:
            form_names = form_names[:1]

        pairs = []  # (form_slug, form_json or None)
        for fname in form_names:
            fj = get(f"pokemon-form/{fname}")
            if fj["is_battle_only"] or fj["is_mega"]:
                continue
            if not rules.form_allowed(fname):
                continue
            if game_forms is not None and fname not in game_forms:
                continue
            pairs.append((fname, fj))

        # Official artwork depicts a variety's headline form, so the first form
        # that actually survives takes the variety's assets; only the genuine
        # sub-forms after it fall back to their own pixel sprite. It has to be
        # the first *surviving* form, not the first listed - Xerneas's default
        # form is battle-only, so the one left standing is not index 0.
        if pairs:
            pairs[0] = (pairs[0][0], None)

        # Gender is a property of the VARIETY, not the species: Raichu has a
        # female sprite, Alolan Raichu does not, though the flag covers both.
        has_female = bool(vj["sprites"].get("front_female"))

        for fslug, fj in pairs:
            if has_female and not gender_is_variety:
                made = [_entry(species_name, vname, fslug, "M", vj, fj),
                        _entry(species_name, vname, fslug, "F", vj, fj)]
            else:
                made = [_entry(species_name, vname, fslug, None, vj, fj)]
            entries.extend(e for e in made if e is not None)

    return _tag(species_name, entries, legendary, here)


def _tag(species, entries, legendary, appendix_here):
    """Mark what each entry is, so selection can act without re-deriving it."""
    if not entries:
        return entries

    # Catchable once per save, so the extra forms cannot be had with the
    # player's own OT: Genesect's Drives, Hoopa Unbound, Magearna Original
    # Colour, Zygarde 10%, Ogerpon's masks, Urshifu's styles, Calyrex's riders.
    if legendary:
        for e in entries[1:]:
            e["legendary_alt"] = True

    for e in entries:
        if e["variety"] in appendix_here:
            e["appendix"] = True

    config = rules.reducible_set(species)
    if config:
        reduced = set(config.get("reduced", ()))
        for i, e in enumerate(entries):
            e["reducible"] = species
            # Rank 0 is the canonical form and survives every level; rank 1
            # survives "reduced"; rank 2 needs the full set.
            e["reduce_rank"] = 0 if i == 0 else (1 if e["form"] in reduced else 2)

    return entries
