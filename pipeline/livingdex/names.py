"""Names as the games spell them.

PokéAPI slugs drop punctuation and accents ("flabebe", "mr-mime"), so names come
from its English name lists; the slug is only a fallback for the few forms that
have none.
"""

import re

from .pokeapi import get

GENDER_SYMBOL = {"M": "♂", "F": "♀"}


def english(items):
    for item in items or []:
        if item.get("language", {}).get("name") == "en":
            return item["name"]
    return None


def titleise(slug):
    return " ".join(p.capitalize() for p in slug.split("-"))


def resource_name(kind, slug):
    """An item, move or location's English name: "Mt. Coronet", "Poké Ball"."""
    return english(get(f"{kind}/{slug}").get("names")) or titleise(slug)


def species_name(species):
    return english(get(f"pokemon-species/{species}").get("names")) or titleise(species)


def form_label(species, form):
    """What sets a form apart from its siblings: "Galarian", "Ice Rider".

    None for the base form. The species is shown beside it, so the label never
    repeats it, and the trailing "Form"/"Forme" is dropped.
    """
    if form == species:
        return None
    name = english(get(f"pokemon-form/{form}").get("form_names"))
    if not name:
        suffix = form.removeprefix(species).strip("-")
        return suffix.replace("-", " ").title() or None
    name = re.sub(r"\s+Forme?(?=\s*\(|$)", "", name)
    # "Paldean Form (Aqua Breed)" -> "Paldean, Aqua Breed", so it never nests
    # inside the brackets of the display name.
    return re.sub(r"\s*\((.*)\)$", r", \1", name)


def display_name(species, form, gender):
    """'Squawkabilly (Blue Plumage)', 'Raichu (♀)', 'Nidoran♀'."""
    base = species_name(species)
    parts = [p for p in [form_label(species, form)] if p]
    # Nidoran's name already carries its gender.
    if gender and not base.endswith(tuple(GENDER_SYMBOL.values())):
        parts.append(GENDER_SYMBOL[gender])
    return f"{base} ({', '.join(parts)})" if parts else base
