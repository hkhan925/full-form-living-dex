"""Turn a catalogue plus settings into the positions a player physically fills.

Each dex section starts on a clean box boundary, so a species appearing in the
base dex and both DLC dexes occupies three separate positions. The game
registers it once; a living dex wants a copy in each.

Positions are derived here rather than stored, because they depend on which
entries the settings include.
"""

from . import settings as settings_mod
from .catalog import DEX_LABELS, GAMES, build_catalog
from .pokeapi import get

BOX_SIZE = 30

__all__ = ["BOX_SIZE", "GAMES", "DEX_LABELS", "build_catalog", "build_layout",
           "compute_layout", "find", "evolution_line", "box_of", "slot_of"]


def box_of(position):
    return (position - 1) // BOX_SIZE + 1


def slot_of(position):
    return (position - 1) % BOX_SIZE + 1


def pad_to_box(total):
    """Round a running total up to a whole number of boxes."""
    return ((total + BOX_SIZE - 1) // BOX_SIZE) * BOX_SIZE


def compute_layout(catalog, overrides=None):
    """Select entries, then number them into boxes."""
    s = settings_mod.merge(overrides)

    by_dex = {}
    for entry in catalog["entries"]:
        by_dex.setdefault(entry["dex"], []).append(entry)

    entries, sections = [], []
    cursor = s["offset_boxes"] * BOX_SIZE

    for section in catalog["sections"]:
        chosen = [e for e in by_dex.get(section["dex"], [])
                  if settings_mod.includes(e, s)]
        start = cursor + 1
        for i, entry in enumerate(chosen):
            position = start + i
            entries.append({**entry, "position": position,
                            "box": box_of(position), "slot": slot_of(position)})
        cursor += len(chosen)
        sections.append({
            "dex": section["dex"],
            "label": section["label"],
            "entries": len(chosen),
            "start_position": start,
            "start_box": box_of(start),
            "start_slot": slot_of(start),
            "end_position": cursor,
            "end_box": box_of(cursor) if chosen else box_of(start),
            "end_slot": slot_of(cursor) if chosen else 0,
        })
        # The next dex opens on a fresh box.
        cursor = pad_to_box(cursor)

    return {
        "game": catalog["game"],
        "settings": s,
        "box_size": BOX_SIZE,
        "sections": sections,
        "total_entries": len(entries),
        "entries": entries,
    }


def build_layout(game, overrides=None):
    """Convenience: build the catalogue and lay it out in one step."""
    return compute_layout(build_catalog(game), overrides)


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
