"""Write data/evolutions.json from the cached chains and the catalogues.

Separate from `livingdex <game> --save` because it is not per-game: one file
answers all four, and it is keyed by the forms the catalogues actually hold, so
it wants them all written first.

    python scripts/fetch_chains.py      # once, then prune_cache.py
    python scripts/build_evolutions.py
"""

import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))

from livingdex import evolution, pokeapi  # noqa: E402


def main():
    path, data = evolution.save()
    pokeapi.flush()

    edges = sum(len(c["edges"]) for c in data["chains"])
    size = os.path.getsize(path) / 1e6
    print(f"wrote {path} ({size:.2f} MB)")
    print(f"{len(data['chains'])} chains, {edges} edges, "
          f"{len(data['lines'])} forms with a line")


if __name__ == "__main__":
    main()
