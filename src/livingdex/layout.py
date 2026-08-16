"""Box layout: turn a game's dexes into the positions a player physically fills.

Each dex section starts on a clean box boundary, so a species appearing in the
base dex and both DLC dexes occupies three separate positions. The game
registers it once; a living dex wants a copy in each.
"""

from .expand import expand_species
from .pokeapi import get

BOX_SIZE = 30

GAMES = {
    "sword-shield": ["galar", "isle-of-armor", "crown-tundra"],
    "scarlet-violet": ["paldea", "kitakami", "blueberry"],
    "legends-za": ["lumiose-city", "hyperspace"],
    "legends-arceus": ["hisui"],
}


def box_of(position):
    return (position - 1) // BOX_SIZE + 1


def slot_of(position):
    return (position - 1) % BOX_SIZE + 1


def pad_to_box(total):
    """Round a running total up to a whole number of boxes."""
    return ((total + BOX_SIZE - 1) // BOX_SIZE) * BOX_SIZE


def build_section(dex_name):
    dex = get(f"pokedex/{dex_name}")
    slots = sorted(dex["pokemon_entries"], key=lambda e: e["entry_number"])
    entries = []
    for slot in slots:
        species = slot["pokemon_species"]["name"]
        for entry in expand_species(species, dex_name):
            entry = dict(entry)
            entry["dex"] = dex_name
            entry["dex_no"] = slot["entry_number"]
            entries.append(entry)
    return entries


def build_layout(game, offset_boxes=0):
    if game not in GAMES:
        raise ValueError(f"unknown game '{game}'; try: {', '.join(sorted(GAMES))}")

    entries, sections = [], []
    cursor = offset_boxes * BOX_SIZE

    for dex_name in GAMES[game]:
        section = build_section(dex_name)
        start = cursor + 1
        for i, e in enumerate(section):
            e["position"] = start + i
            e["box"] = box_of(e["position"])
            e["slot"] = slot_of(e["position"])
        entries.extend(section)
        cursor += len(section)
        sections.append({
            "dex": dex_name,
            "entries": len(section),
            "start_position": start,
            "start_box": box_of(start),
            "start_slot": slot_of(start),
            "end_position": cursor,
            "end_box": box_of(cursor),
            "end_slot": slot_of(cursor),
        })
        cursor = pad_to_box(cursor)

    return {
        "game": game,
        "offset_boxes": offset_boxes,
        "box_size": BOX_SIZE,
        "sections": sections,
        "total_entries": len(entries),
        "entries": entries,
    }


def find(layout, query):
    """Entries matching a species name, form name, or dex number.

    Deliberately multi-valued: for the Gen 8/9 DLC the game never shows you the
    DLC dex number, so you search by name and need every section's answer at
    once.
    """
    q = str(query).lower().strip()
    if q.isdigit():
        n = int(q)
        return [e for e in layout["entries"] if e["dex_no"] == n]
    return [e for e in layout["entries"]
            if q == e["species"] or q in e["form"].lower()
            or q in e["display_name"].lower()]


def evolution_line(species):
    """Species in this one's evolution chain, in evolution order."""
    sp = get(f"pokemon-species/{species}")
    chain = get(sp["evolution_chain"]["url"].replace(
        "https://pokeapi.co/api/v2/", ""))["chain"]
    names, queue = [], [chain]
    while queue:
        node = queue.pop(0)
        names.append(node["species"]["name"])
        queue.extend(node["evolves_to"])
    return names
