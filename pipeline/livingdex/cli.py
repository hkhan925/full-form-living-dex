"""`livingdex build` regenerates every committed output; `livingdex check-links`
checks the Bulbapedia links against the live wiki."""

import argparse
import json
import sys

from . import evolution, links, obtain, pokeapi, sprites
from .catalog import GAMES, build_catalog, dumps
from .paths import CATALOG_DIR, EVOLUTION_DIR, ROOT


def build_all():
    """Every catalogue, every evolution file, and the sprite sources they need."""
    catalogs, sources, forms = {}, {}, {}
    for game in GAMES:
        catalogs[game], game_sources = build_catalog(game)
        sources.update(game_sources)
        forms[game] = {
            (e["species"], e["form"]) for s in catalogs[game]["sections"] for e in s["entries"]
        }
    everything = evolution.build(set().union(*forms.values()))
    evolutions = {
        game: evolution.for_game(everything, game, {form for _, form in forms[game]})
        for game in GAMES
    }
    # HOME gives nothing by itself; everything in it came from a game.
    for game, catalog in catalogs.items():
        if game == "home":
            continue
        how = obtain.methods(game, catalog, evolutions[game])
        for section in catalog["sections"]:
            for entry in section["entries"]:
                if entry["form"] in how:
                    entry["how"] = how[entry["form"]]
    return catalogs, evolutions, sources


def build():
    catalogs, evolutions, sources = build_all()
    # Sprites first: a failed download leaves the committed data untouched.
    fetched, removed = sprites.sync(sources)

    CATALOG_DIR.mkdir(parents=True, exist_ok=True)
    for game, catalog in catalogs.items():
        (CATALOG_DIR / f"{game}.json").write_text(dumps(catalog), "utf-8")
    EVOLUTION_DIR.mkdir(parents=True, exist_ok=True)
    for game, data in evolutions.items():
        text = json.dumps(data, indent=1, ensure_ascii=False) + "\n"
        (EVOLUTION_DIR / f"{game}.json").write_text(text, "utf-8")
    pokeapi.save()

    for game, catalog in catalogs.items():
        counts = " · ".join(f"{s['label']} {len(s['entries'])}" for s in catalog["sections"])
        lines = len(evolutions[game]["lines"])
        print(f"{game:<15} {counts} · {lines} with an evolution line")
    print(f"sprites        {len(sources)} files, {fetched} fetched, {removed} removed")
    print(f"wrote {CATALOG_DIR.relative_to(ROOT)}/, {EVOLUTION_DIR.relative_to(ROOT)}/")


def check_links():
    count, problems = links.check()
    for p in problems:
        print(f"  {p}")
    if problems:
        sys.exit(f"{len(problems)} bad links")
    print(f"all {count} species resolve")


def main():
    parser = argparse.ArgumentParser(prog="livingdex")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("build", help="regenerate data/ and web/public/sprites/")
    commands.add_parser("check-links", help="check Bulbapedia links (network)")
    args = parser.parse_args()
    {"build": build, "check-links": check_links}[args.command]()


if __name__ == "__main__":
    main()
