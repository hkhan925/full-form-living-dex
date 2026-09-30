"""`livingdex build` regenerates every committed output; `livingdex check-links`
checks the Bulbapedia links against the live wiki."""

import argparse
import json
import sys

from . import evolution, links, pokeapi, sprites
from .catalog import GAMES, build_catalog, dumps
from .paths import CATALOG_DIR, EVOLUTIONS, ROOT


def build_all():
    """Every catalogue, the evolution file, and the sprite sources they need."""
    catalogs, sources = {}, {}
    for game in GAMES:
        catalogs[game], game_sources = build_catalog(game)
        sources.update(game_sources)
    forms = {
        (e["species"], e["form"])
        for c in catalogs.values()
        for s in c["sections"]
        for e in s["entries"]
    }
    return catalogs, evolution.build(forms), sources


def build():
    catalogs, evolutions, sources = build_all()
    # Sprites first: a failed download leaves the committed data untouched.
    fetched, removed = sprites.sync(sources)

    CATALOG_DIR.mkdir(parents=True, exist_ok=True)
    for game, catalog in catalogs.items():
        (CATALOG_DIR / f"{game}.json").write_text(dumps(catalog), "utf-8")
    EVOLUTIONS.write_text(json.dumps(evolutions, indent=1, ensure_ascii=False) + "\n", "utf-8")
    pokeapi.save()

    for game, catalog in catalogs.items():
        counts = " · ".join(f"{s['label']} {len(s['entries'])}" for s in catalog["sections"])
        print(f"{game:<15} {counts}")
    print(f"evolutions     {len(evolutions['chains'])} chains, {len(evolutions['lines'])} forms")
    print(f"sprites        {len(sources)} files, {fetched} fetched, {removed} removed")
    print(f"wrote {CATALOG_DIR.relative_to(ROOT)}/, {EVOLUTIONS.relative_to(ROOT)}")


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
