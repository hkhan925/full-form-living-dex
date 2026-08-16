"""Fold the original per-file PokeAPI cache into the single-file store.

The old layout wrote one small JSON per URL, with '/' mangled to '_'. That is
several thousand files for a dataset that is static per game release.
"""

import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "src"))

OLD_DIR = os.path.join(ROOT, "cache")
NEW_PATH = os.path.join(ROOT, "data", "pokeapi-cache.json")


def main():
    if not os.path.isdir(OLD_DIR):
        print("no legacy cache/ directory - nothing to migrate")
        return

    store = {}
    if os.path.exists(NEW_PATH):
        with open(NEW_PATH, encoding="utf-8") as f:
            store = json.load(f)

    added = 0
    for name in os.listdir(OLD_DIR):
        if not name.endswith(".json"):
            continue
        path = name[:-len(".json")].replace("_", "/")
        if path in store:
            continue
        with open(os.path.join(OLD_DIR, name), encoding="utf-8") as f:
            store[path] = json.load(f)
        added += 1

    os.makedirs(os.path.dirname(NEW_PATH), exist_ok=True)
    with open(NEW_PATH, "w", encoding="utf-8") as f:
        json.dump(store, f, separators=(",", ":"), sort_keys=True)

    size_mb = os.path.getsize(NEW_PATH) / 1e6
    print(f"migrated {added} responses ({len(store)} total) -> {size_mb:.1f} MB")


if __name__ == "__main__":
    main()
