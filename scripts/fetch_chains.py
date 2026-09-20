"""Pull every evolution chain the four catalogues touch into the cache.

Chains are the one resource the build never asks for. `expand_species` has no
use for them and `evolution_line` fetches one at a time on demand, so the
committed snapshot arrived with exactly one chain in it - the one a test looks
at. Evolution conditions need all of them, and a resource nothing fetches is a
resource nothing caches.

Run once, then `python scripts/prune_cache.py`.
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))

from livingdex import pokeapi  # noqa: E402

CATALOG_DIR = os.path.join(ROOT, "data", "catalog")


def catalog_species():
    """Every species named by a catalogue, in a stable order."""
    names = set()
    for fname in sorted(os.listdir(CATALOG_DIR)):
        if not fname.endswith(".json"):
            continue
        with open(os.path.join(CATALOG_DIR, fname), encoding="utf-8") as f:
            for entry in json.load(f)["entries"]:
                names.add(entry["species"])
    return sorted(names)


# The fields of a step that name a resource worth its proper English name.
# Everything else a condition mentions - a region, a time of day, a nature - is
# a bare string that title-cases back cleanly; "mt-coronet" does not.
NAMED = {"item": "item", "held_item": "item", "location": "location",
         "known_move": "move", "used_move": "move"}


def steps(node):
    for child in node.get("evolves_to", []):
        yield from child.get("evolution_details", [])
        yield from steps(child)


def fetch_named(chain_urls):
    """The items, moves and locations the fetched chains' conditions name."""
    wanted = set()
    for url in chain_urls:
        for step in steps(pokeapi.get_url(url)["chain"]):
            for field, kind in NAMED.items():
                value = step.get(field)
                if value:
                    wanted.add(f"{kind}/{value['name']}")
    for path in sorted(wanted):
        pokeapi.get(path)
    return len(wanted)


def main():
    before = pokeapi.cached_count()
    species = catalog_species()

    urls, missing = {}, []
    for name in species:
        url = pokeapi.get(f"pokemon-species/{name}").get("evolution_chain", {})
        url = url.get("url") if isinstance(url, dict) else None
        # Not every species has one. A species that evolves from nothing and
        # into nothing is still a chain of one upstream, so this is rare, but
        # it is a null rather than an error when it happens.
        (urls.setdefault(url, []).append(name) if url else missing.append(name))

    failed = []
    for i, (url, members) in enumerate(sorted(urls.items()), 1):
        try:
            pokeapi.get_url(url)
        except Exception as exc:  # noqa: BLE001 - one bad chain must not stop 503
            failed.append((url, members, str(exc)))
        if i % 50 == 0:
            print(f"  {i}/{len(urls)}")

    bad = {f[0] for f in failed}
    named = fetch_named(u for u in urls if u not in bad)
    pokeapi.flush()

    print(f"{len(species)} species, {len(urls)} chains, {named} named resources")
    print(f"cache {before} -> {pokeapi.cached_count()} resources")
    if missing:
        print(f"no chain linked: {', '.join(missing)}")
    for url, members, exc in failed:
        print(f"FAILED {url} ({', '.join(members)}): {exc}")


if __name__ == "__main__":
    main()
