"""Command line entry point."""

import argparse
import json
import os

from . import pokeapi
from .layout import GAMES, build_layout, evolution_line, find

_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LAYOUT_DIR = os.path.join(_ROOT, "data", "layouts")


def print_sections(layout):
    print(f"=== {layout['game']} (offset {layout['offset_boxes']} boxes) ===")
    for s in layout["sections"]:
        print(f"  {s['dex']:<14} {s['entries']:>4} entries   "
              f"Box {s['start_box']} slot {s['start_slot']}"
              f"  ->  Box {s['end_box']} slot {s['end_slot']}")
    print(f"  total: {layout['total_entries']} entries")


def print_hits(hits, label):
    if not hits:
        print(f"  {label:<18} not in this game's dexes")
        return
    by_dex = {}
    for h in hits:
        by_dex.setdefault(h["dex"], []).append(h)
    for dex, items in by_dex.items():
        head = items[0]
        print(f"  {label:<18} #{head['dex_no']:<4} {dex}")
        for e in items:
            print(f"      Box {e['box']:>2} slot {e['slot']:>2}   {e['display_name']}")


def main():
    ap = argparse.ArgumentParser(prog="livingdex")
    ap.add_argument("game", choices=sorted(GAMES))
    ap.add_argument("--offset", type=int, default=0,
                    help="blank 'inbox' boxes left before the dex starts")
    ap.add_argument("--find", help="species name, form name, or dex number")
    ap.add_argument("--line", action="store_true",
                    help="with --find, show the whole evolution line")
    ap.add_argument("--save", action="store_true",
                    help="write the layout to data/layouts/")
    args = ap.parse_args()

    layout = build_layout(args.game, args.offset)
    print_sections(layout)

    if args.find:
        print()
        targets = [args.find]
        if args.line and not args.find.isdigit():
            targets = evolution_line(args.find)
        for t in targets:
            print_hits(find(layout, t), t)

    if args.save:
        os.makedirs(LAYOUT_DIR, exist_ok=True)
        path = os.path.join(LAYOUT_DIR, f"{args.game}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(layout, f, indent=2)
        print(f"\nwrote {path}")

    pokeapi.flush()


if __name__ == "__main__":
    main()
