"""Build the catalogue: every entry a game could contribute, in canonical order.

The catalogue is deliberately not a layout. It carries no positions, because a
position depends on which entries are included, and that is a per-player setting.
Baking positions in was the reason toggles were impossible - switching Alcremie
off shifts the 366 Galar entries after it by 62 slots.

So this emits the ordered candidates with their tags, and livingdex.layout turns
them into boxes once settings are known.
"""

from .expand import expand_species
from .pokeapi import get

GAMES = {
    "sword-shield": ["galar", "isle-of-armor", "crown-tundra"],
    "scarlet-violet": ["paldea", "kitakami", "blueberry"],
    "legends-za": ["lumiose-city", "hyperspace"],
    "legends-arceus": ["hisui"],
}

DEX_LABELS = {
    "galar": "Galar", "isle-of-armor": "Isle of Armor",
    "crown-tundra": "Crown Tundra", "paldea": "Paldea", "kitakami": "Kitakami",
    "blueberry": "Blueberry", "lumiose-city": "Lumiose",
    "hyperspace": "Hyperspace", "hisui": "Hisui",
}


def build_section(dex_name, seen_species):
    """Candidates for one dex, in dex order, appendix entries last."""
    dex = get(f"pokedex/{dex_name}")
    slots = sorted(dex["pokemon_entries"], key=lambda e: e["entry_number"])

    numbered, appendix = [], []
    for slot in slots:
        species = slot["pokemon_species"]["name"]
        repeat = species in seen_species
        for entry in expand_species(species, dex_name):
            entry = dict(entry)
            entry["dex"] = dex_name
            entry["dex_no"] = slot["entry_number"]
            entry["repeat"] = repeat
            # Appendix entries sit after the whole numbered sequence, not beside
            # their own dex number - which is how they are actually stored.
            (appendix if entry["appendix"] else numbered).append(entry)

    return numbered + appendix


def build_catalog(game):
    if game not in GAMES:
        raise ValueError(f"unknown game '{game}'; try: {', '.join(sorted(GAMES))}")

    entries, sections = [], []
    seen_species = set()

    for dex_name in GAMES[game]:
        section = build_section(dex_name, seen_species)
        entries.extend(section)
        sections.append({
            "dex": dex_name,
            "label": DEX_LABELS.get(dex_name, dex_name),
            "candidates": len(section),
        })
        seen_species.update(e["species"] for e in section)

    return {
        "game": game,
        "box_size": 30,
        "sections": sections,
        "candidates": len(entries),
        "entries": entries,
    }
