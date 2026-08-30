"""Command line entry point."""

import argparse
import json
import os

from . import pokeapi, settings as settings_mod
from .catalog import GAMES, build_catalog
from .layout import compute_layout, evolution_line, find

_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CATALOG_DIR = os.path.join(_ROOT, "data", "catalog")


def parse_reduce(values):
    """--reduce alcremie=reduced --reduce unown=one"""
    out = {}
    for item in values or []:
        if "=" not in item:
            raise SystemExit(f"--reduce expects species=level, got '{item}'")
        species, level = item.split("=", 1)
        out[species] = level
    return out


def print_sections(layout):
    s = layout["settings"]
    tweaks = [k for k, v in (
        ("legendary forms", s["legendary_forms"] == "all"),
        ("no genders", not s["gender_differences"]),
        ("no DLC repeats", not s["dlc_repeats"]),
        ("appendix", s["appendix"]),
    ) if v]
    tweaks += [f"{k}={v}" for k, v in sorted(s["reduce"].items()) if v != "all"]
    suffix = f"  [{', '.join(tweaks)}]" if tweaks else ""

    print(f"=== {layout['game']} (offset {s['offset_boxes']} boxes){suffix} ===")
    for sec in layout["sections"]:
        print(f"  {sec['dex']:<14} {sec['entries']:>4} entries   "
              f"Box {sec['start_box']} slot {sec['start_slot']}"
              f"  ->  Box {sec['end_box']} slot {sec['end_slot']}")
    print(f"  total: {layout['total_entries']} entries")


def print_hits(hits, label):
    if not hits:
        print(f"  {label:<18} not in this game's dexes")
        return
    by_dex = {}
    for hit in hits:
        by_dex.setdefault(hit["dex"], []).append(hit)
    for dex, items in by_dex.items():
        print(f"  {label:<18} #{items[0]['dex_no']:<4} {dex}")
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
                    help="write the catalogue to data/catalog/")

    g = ap.add_argument_group("settings")
    g.add_argument("--legendary-forms", choices=["one", "all"], default="one",
                   help="slots per legendary: one per save (default), or every form")
    g.add_argument("--no-genders", action="store_true",
                   help="collapse gender differences into one slot")
    g.add_argument("--no-dlc-repeats", action="store_true",
                   help="one slot per species per game, not per dex")
    g.add_argument("--appendix", action="store_true",
                   help="include storable extras like Eternal Flower Floette")
    g.add_argument("--reduce", action="append", metavar="SPECIES=LEVEL",
                   help="dial down a large form set, e.g. alcremie=reduced")
    args = ap.parse_args()

    overrides = {
        "offset_boxes": args.offset,
        "legendary_forms": args.legendary_forms,
        "gender_differences": not args.no_genders,
        "dlc_repeats": not args.no_dlc_repeats,
        "appendix": args.appendix,
        "reduce": parse_reduce(args.reduce),
    }
    settings_mod.merge(overrides)  # fail fast on a bad value

    catalog = build_catalog(args.game)
    layout = compute_layout(catalog, overrides)
    print_sections(layout)

    if args.find:
        print()
        targets = [args.find]
        if args.line and not args.find.isdigit():
            targets = evolution_line(args.find)
        for target in targets:
            print_hits(find(layout, target), target)

    if args.save:
        os.makedirs(CATALOG_DIR, exist_ok=True)
        path = os.path.join(CATALOG_DIR, f"{args.game}.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(catalog, f, indent=2)
        print(f"\nwrote {path} ({catalog['candidates']} candidates)")

    pokeapi.flush()


if __name__ == "__main__":
    main()
