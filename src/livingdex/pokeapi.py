"""Cached PokeAPI client.

Responses are pinned in a single JSON store rather than thousands of small
files: the dataset is static per game release, so a committed snapshot makes
rebuilds instant and reproducible, and one file is far kinder to git and to a
frontend that wants to bundle it.
"""

import json
import os
import urllib.request

BASE = "https://pokeapi.co/api/v2"
USER_AGENT = "livingdex/0.1"

_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CACHE_PATH = os.path.join(_ROOT, "data", "pokeapi-cache.json")

_store = None
_dirty = False


def _load():
    global _store
    if _store is None:
        if os.path.exists(CACHE_PATH):
            with open(CACHE_PATH, encoding="utf-8") as f:
                _store = json.load(f)
        else:
            _store = {}
    return _store


def get(path):
    """Fetch a PokeAPI resource by path (e.g. 'pokemon-species/pikachu')."""
    global _dirty
    path = path.strip("/")
    store = _load()
    if path in store:
        return store[path]

    req = urllib.request.Request(f"{BASE}/{path}", headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=30) as r:
        data = json.loads(r.read().decode("utf-8"))
    store[path] = data
    _dirty = True
    return data


def get_url(url):
    """Fetch by absolute PokeAPI URL (evolution chains link this way)."""
    return get(url.replace(BASE, ""))


def flush():
    """Persist newly fetched responses. Call once at the end of a build."""
    global _dirty
    if not _dirty:
        return 0
    os.makedirs(os.path.dirname(CACHE_PATH), exist_ok=True)
    with open(CACHE_PATH, "w", encoding="utf-8") as f:
        json.dump(_load(), f, separators=(",", ":"), sort_keys=True)
    _dirty = False
    return len(_load())


def cached_count():
    return len(_load())
