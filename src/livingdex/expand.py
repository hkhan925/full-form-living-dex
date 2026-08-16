"""Expand a dex number into the box entries a full-form living dex needs.

One dex number can become anything from one entry to 63. The rules below were
derived from PokeAPI and then corrected against a physically completed Legends
Z-A dex; see docs/FINDINGS.md for what each correction cost.
"""

from . import rules, sprites
from .pokeapi import get

GENDER_SYMBOL = {"M": "♂", "F": "♀"}


def display_name(species, form_slug, gender):
    """Human-readable label. 'squawkabilly-blue-plumage' is not an answer
    someone can read off a screen; 'Squawkabilly (Blue Plumage)' is."""
    base = species.replace("-", " ").title()
    suffix = ""
    if form_slug != species and form_slug.startswith(species):
        suffix = form_slug[len(species):].strip("-")
    elif form_slug != species:
        suffix = form_slug

    parts = []
    if suffix:
        parts.append(suffix.replace("-", " ").title())
    if gender:
        parts.append(GENDER_SYMBOL[gender])
    return f"{base} ({', '.join(parts)})" if parts else base


def _entry(species, variety, form_slug, gender, variety_json, form_json):
    url, tier = sprites.resolve(variety_json, form_json, gender)
    return {
        "species": species,
        "variety": variety,
        "form": form_slug,
        "gender": gender,
        "display_name": display_name(species, form_slug, gender),
        "sprite_url": url,
        "sprite_tier": tier,
    }


def _genders_are_varieties(variety_names):
    """Meowstic, Indeedee, Basculegion and Oinkologne express gender AS separate
    varieties while also setting the species gender flag. Multiplying those
    would produce four entries where the game has two."""
    return any(n.endswith("-male") or n.endswith("-female") for n in variety_names)


def expand_species(species_name, dex_name):
    """Return the ordered box entries for one dex number."""
    sp = get(f"pokemon-species/{species_name}")

    # Legendaries and mythicals are catchable once per save file, so their
    # variant forms cannot be obtained with the player's own OT. One slot each,
    # whatever the form count: Genesect's Drives, Hoopa Unbound, Magearna
    # Original Colour, Zygarde 10%, Ogerpon's masks, Urshifu's styles.
    if sp["is_legendary"] or sp["is_mythical"]:
        default = next(v["pokemon"]["name"] for v in sp["varieties"] if v["is_default"])
        vj = get(f"pokemon/{default}")
        return [_entry(species_name, default, default, None, vj, None)]

    variety_names = [v["pokemon"]["name"] for v in sp["varieties"]]
    kept = [n for n in variety_names if rules.variety_allowed(n)]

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
            # A variety's sole form is the variety itself, not a sub-form; using
            # the form record there would drop us to a pixel sprite needlessly.
            pairs.append((fname, fj if len(form_names) > 1 else None))

        # Gender is a property of the VARIETY, not the species: Raichu has a
        # female sprite, Alolan Raichu does not, though the flag covers both.
        has_female = bool(vj["sprites"].get("front_female"))

        for fslug, fj in pairs:
            if has_female and not gender_is_variety:
                entries.append(_entry(species_name, vname, fslug, "M", vj, fj))
                entries.append(_entry(species_name, vname, fslug, "F", vj, fj))
            else:
                entries.append(_entry(species_name, vname, fslug, None, vj, fj))

    return entries
