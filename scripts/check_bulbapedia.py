"""Check every catalogued species links to a Bulbapedia page that exists.

The link is built from the PokeAPI slug, which is the species' English name
lowercased with its punctuation stripped and its spaces hyphenated. That is a
lossy transform, so web/src/bulbapedia.ts carries a table of the names it
cannot be reversed for - and a name missing from that table produces a link
that looks perfectly reasonable and goes nowhere.

Only the wiki can settle it. This asks it about every species at once, in
batches, and reports the ones it does not recognise. Run it after adding a
game; a new dex brings species this table has never been checked against.
"""

import glob
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://bulbapedia.bulbagarden.net/w/api.php"
USER_AGENT = "livingdex-link-check/0.1 (github.com/hkhan925/full-form-living-dex)"

# MediaWiki caps a titles= query at 50 for anonymous callers.
BATCH = 40


def exceptions():
    """The TITLES table out of bulbapedia.ts, so there is one copy of it."""
    path = os.path.join(ROOT, "web", "src", "bulbapedia.ts")
    with open(path, encoding="utf-8") as f:
        source = f.read()
    body = re.search(
        r"const TITLES: Record<string, string> = \{(.*?)\n\};", source, re.S
    )
    if not body:
        sys.exit(f"Could not find the TITLES table in {path}")
    pairs = re.findall(r'\n\s*"?([a-z0-9-]+)"?:\s*"(.*?)",', body.group(1))
    # A name this misses would quietly be checked in its derived form instead,
    # which is the one shape of failure this script exists to rule out.
    listed = [line for line in body.group(1).splitlines() if ":" in line]
    if len(pairs) != len(listed):
        sys.exit(f"Read {len(pairs)} of {len(listed)} TITLES entries in {path}")
    return dict(pairs)


def title(slug, table):
    if slug in table:
        return table[slug]
    return " ".join(p[:1].upper() + p[1:] for p in slug.split("-"))


def catalogued_species():
    found = set()
    for path in sorted(glob.glob(os.path.join(ROOT, "data", "catalog", "*.json"))):
        with open(path, encoding="utf-8") as f:
            for entry in json.load(f)["entries"]:
                found.add(entry["species"])
    return sorted(found)


def ask(titles):
    # redirects=1 because a redirect resolves in a browser and would otherwise
    # pass silently: "Farfetch's (Pokémon)" spelt with a typographic apostrophe
    # reaches the article, but it is not the title the article is filed under.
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
    table = exceptions()
    species = catalogued_species()
    print(f"{len(species)} species, {len(table)} listed exceptions")

    missing, redirected = [], []
    for i in range(0, len(species), BATCH):
        chunk = species[i:i + BATCH]
        answer = ask([f"{title(s, table)} (Pokémon)" for s in chunk])
        # Anything the wiki had to rewrite - a normalisation or a redirect - is
        # a title we got wrong, whether or not a browser would still land on
        # the article.
        redirected += [(r["from"], r["to"]) for r in answer.get("normalized", [])]
        redirected += [(r["from"], r["to"]) for r in answer.get("redirects", [])]
        missing += [
            page["title"] for pid, page in answer["pages"].items() if int(pid) < 0
        ]
        print(".", end="", flush=True)
        time.sleep(0.4)
    print()

    for wrong in missing:
        print(f"  no such page: {wrong}")
    for source, target in redirected:
        print(f"  not the filed title: {source} -> {target}")

    if missing or redirected:
        sys.exit(f"{len(missing) + len(redirected)} bad links")
    print(f"all {len(species)} resolve")


if __name__ == "__main__":
    main()
