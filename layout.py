"""Box layout for a full-form living dex.

Turns one or more regional dexes into the ordered list of PC box positions a
player physically fills, and answers "where does this Pokemon go?".

Each dex section starts on a clean box boundary, so a species appearing in the
base dex and in two DLC dexes occupies three separate positions - which is what
a full living dex wants, even though the game registers it once.
"""

import argparse
import json
import os
import sys

from expand import BOX_SIZE, expand_species, get

GAMES = {
    "sword-shield": ["galar", "isle-of-armor", "crown-tundra"],
    "scarlet-violet": ["paldea", "kitakami", "blueberry"],
    "legends-za": ["lumiose-city", "hyperspace"],
    "legends-arceus": ["hisui"],
}

CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "layouts")


def pad_to_box(n):
    """Round a running total up to the next whole box."""
    return ((n + BOX_SIZE - 1) // BOX_SIZE) * BOX_SIZE


def build_section(dex_name):
    """Expand one regional dex into ordered entries."""
    dex = get(f"https://pokeapi.co/api/v2/pokedex/{dex_name}")
    slots = sorted(dex["pokemon_entries"], key=lambda e: e["entry_number"])
    entries = []
    for slot in slots:
        species = slot["pokemon_species"]["name"]
        forms, _ = expand_species(species, dex_name)
        for form in forms:
            entries.append({
                "dex": dex_name,
                "dex_no": slot["entry_number"],
                "species": species,
                "form": form,
            })
    return entries


def build_layout(game, offset_boxes=0):
    """Concatenate a game's dexes, each starting on a fresh box."""
    if game not in GAMES:
        raise SystemExit(f"unknown game '{game}'; try: {', '.join(GAMES)}")

    entries = []
    sections = []
    cursor = offset_boxes * BOX_SIZE

    for dex_name in GAMES[game]:
        section = build_section(dex_name)
        start = cursor + 1
        for i, e in enumerate(section):
            e["position"] = start + i
            e["box"] = (e["position"] - 1) // BOX_SIZE + 1
            e["slot"] = (e["position"] - 1) % BOX_SIZE + 1
        entries.extend(section)
        cursor += len(section)
        sections.append({
            "dex": dex_name,
            "entries": len(section),
            "start_position": start,
            "start_box": (start - 1) // BOX_SIZE + 1,
            "end_position": cursor,
            "end_box": (cursor - 1) // BOX_SIZE + 1,
            "end_slot": (cursor - 1) % BOX_SIZE + 1,
        })
        cursor = pad_to_box(cursor)  # next dex starts on a clean box

    return {"game": game, "offset_boxes": offset_boxes,
            "sections": sections, "entries": entries}


def evolution_line(species):
    """Every species in this one's evolution chain, in evolution order."""
    sp = get(f"https://pokeapi.co/api/v2/pokemon-species/{species}")
    chain = get(sp["evolution_chain"]["url"])["chain"]
    names, stack = [], [chain]
    while stack:
        node = stack.pop(0)
        names.append(node["species"]["name"])
        stack.extend(node["evolves_to"])
    return names


def find(layout, query):
    """Match by species name, form name, or dex number - across all sections."""
    q = query.lower().strip()
    if q.isdigit():
        n = int(q)
        return [e for e in layout["entries"] if e["dex_no"] == n]
    return [e for e in layout["entries"]
            if q == e["species"] or q in e["form"].lower()]


def print_hits(hits, label):
    if not hits:
        print(f"  {label}: not in this game's dexes")
        return
    by_dex = {}
    for h in hits:
        by_dex.setdefault(h["dex"], []).append(h)
    for dex, items in by_dex.items():
        first, last = items[0], items[-1]
        span = (f"Box {first['box']} slot {first['slot']}" if len(items) == 1
                else f"Box {first['box']} slot {first['slot']} "
                     f"-> Box {last['box']} slot {last['slot']} "
                     f"({len(items)} forms)")
        print(f"  {label:<16} #{first['dex_no']:<4} {dex:<14} {span}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("game", choices=sorted(GAMES))
    ap.add_argument("--offset", type=int, default=0,
                    help="blank 'inbox' boxes to leave before the dex starts")
    ap.add_argument("--find", help="species name or dex number")
    ap.add_argument("--line", action="store_true",
                    help="with --find, show the whole evolution line")
    ap.add_argument("--save", action="store_true")
    args = ap.parse_args()

    layout = build_layout(args.game, args.offset)

    print(f"=== {args.game} (offset {args.offset} boxes) ===")
    for s in layout["sections"]:
        print(f"  {s['dex']:<14} {s['entries']:>4} entries   "
              f"Box {s['start_box']} slot 1  ->  "
              f"Box {s['end_box']} slot {s['end_slot']}")
    print(f"  total: {len(layout['entries'])} entries")

    if args.find:
        print()
        targets = [args.find]
        if args.line and not args.find.isdigit():
            targets = evolution_line(args.find)
        for t in targets:
            print_hits(find(layout, t), t)

    if args.save:
        os.makedirs(CACHE_DIR, exist_ok=True)
        path = os.path.join(CACHE_DIR, f"{args.game}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(layout, f, indent=2)
        print(f"\nwrote {path}")


if __name__ == "__main__":
    main()
