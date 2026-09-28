"""Check every species' Bulbapedia link (web/src/format.ts) reaches its page.

Bulbapedia files species as "<Name> (Pokémon)" with a straight apostrophe, where
PokéAPI writes Farfetch’d with a curly one. A title that redirects or does not
exist is reported. Needs the network.
"""

import json
import time
import urllib.parse
import urllib.request

from . import USER_AGENT
from .paths import CATALOG_DIR

API = "https://bulbapedia.bulbagarden.net/w/api.php"
BATCH = 40  # MediaWiki caps anonymous titles= queries at 50.


def title(species_name):
    for curly in "’ʼ‘":
        species_name = species_name.replace(curly, "'")
    return f"{species_name} (Pokémon)"


def _species_names():
    names = {}
    for path in sorted(CATALOG_DIR.glob("*.json")):
        for section in json.loads(path.read_text("utf-8"))["sections"]:
            for e in section["entries"]:
                names[e["species"]] = e["species_name"]
    return [names[k] for k in sorted(names)]


def _ask(titles):
    query = urllib.parse.urlencode({"action": "query", "format": "json",
                                    "redirects": "1", "titles": "|".join(titles)})
    req = urllib.request.Request(f"{API}?{query}", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read().decode("utf-8"))["query"]


def check():
    """Returns the problems found, empty when every link resolves."""
    names = _species_names()
    problems = []
    for i in range(0, len(names), BATCH):
        answer = _ask([title(n) for n in names[i:i + BATCH]])
        for r in answer.get("normalized", []) + answer.get("redirects", []):
            problems.append(f"not the filed title: {r['from']} -> {r['to']}")
        for pid, page in answer["pages"].items():
            if int(pid) < 0:
                problems.append(f"no such page: {page['title']}")
        time.sleep(0.4)
    return len(names), problems
