"""Check every catalogued species links to a Bulbapedia page that exists.

Bulbapedia titles each species page "<Name> (Pokémon)", so the link is the name
the catalogue already carries. Almost: PokeAPI writes Farfetch'd and Sirfetch'd
with a typographic apostrophe, and Bulbapedia files them under the straight
one. web/src/bulbapedia.ts substitutes it, and this checks that substituting it
is the whole of the difference.

Only the wiki can settle that. This asks it about every species at once, in
batches, and reports anything it does not recognise or has to rewrite. Run it
after adding a game; a new dex brings names this has never been checked
against.
"""

import glob
import json
import os
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://bulbapedia.bulbagarden.net/w/api.php"
USER_AGENT = "livingdex-link-check/0.1 (github.com/hkhan925/full-form-living-dex)"

# MediaWiki caps a titles= query at 50 for anonymous callers.
BATCH = 40

# Keep in step with the substitution in web/src/bulbapedia.ts.
APOSTROPHES = {"’": "'", "ʼ": "'", "‘": "'"}


def title(species_name):
    for wrong, right in APOSTROPHES.items():
        species_name = species_name.replace(wrong, right)
    return f"{species_name} (Pokémon)"


def catalogued_names():
    """Every distinct species name across the built catalogues."""
    found = {}
    for path in sorted(glob.glob(os.path.join(ROOT, "data", "catalog", "*.json"))):
        with open(path, encoding="utf-8") as f:
            for entry in json.load(f)["entries"]:
                found[entry["species"]] = entry["species_name"]
    return [found[k] for k in sorted(found)]


def ask(titles):
    # redirects=1 because a redirect resolves in a browser and would otherwise
    # pass silently: the typographic apostrophe reaches the article, but it is
    # not the title the article is filed under.
    query = urllib.parse.urlencode(
        {
            "action": "query",
            "format": "json",
            "redirects": "1",
            "titles": "|".join(titles),
        }
    )
    req = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))["query"]


def main():
    names = catalogued_names()
    print(f"{len(names)} species")

    missing, rewritten = [], []
    for i in range(0, len(names), BATCH):
        answer = ask([title(n) for n in names[i:i + BATCH]])
        rewritten += [(r["from"], r["to"]) for r in answer.get("normalized", [])]
        rewritten += [(r["from"], r["to"]) for r in answer.get("redirects", [])]
        missing += [
            page["title"] for pid, page in answer["pages"].items() if int(pid) < 0
        ]
        print(".", end="", flush=True)
        time.sleep(0.4)
    print()

    for wrong in missing:
        print(f"  no such page: {wrong}")
    for source, target in rewritten:
        print(f"  not the filed title: {source} -> {target}")

    if missing or rewritten:
        sys.exit(f"{len(missing) + len(rewritten)} bad links")
    print(f"all {len(names)} resolve")


if __name__ == "__main__":
    main()
