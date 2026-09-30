"""PokéAPI client backed by a committed snapshot.

Every response the build has needed is stored in pokeapi-cache.json, pruned to
the fields the pipeline reads, so a build is offline and reproducible. Anything
missing is fetched and added; `save()` writes the snapshot back.
"""

import json
import urllib.request

from . import USER_AGENT
from .paths import CACHE

BASE = "https://pokeapi.co/api/v2/"

_store = None
_dirty = False


def _load():
    global _store
    if _store is None:
        _store = json.loads(CACHE.read_text("utf-8")) if CACHE.exists() else {}
    return _store


def get(path):
    """A resource by path ('pokemon-species/pikachu') or by absolute URL."""
    global _dirty
    path = path.removeprefix(BASE).strip("/")
    store = _load()
    if path not in store:
        req = urllib.request.Request(BASE + path, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=30) as r:
            store[path] = prune(path, json.loads(r.read().decode("utf-8")))
        _dirty = True
    return store[path]


def save():
    """Write the snapshot back if anything was fetched."""
    global _dirty
    if _dirty:
        store = {path: prune(path, value) for path, value in _load().items()}
        CACHE.write_text(json.dumps(store, separators=(",", ":"), sort_keys=True), "utf-8")
        _dirty = False


# --- pruning -----------------------------------------------------------------
# A raw response is mostly move lists, stats and per-generation sprite sets. Each
# pruner keeps only what the pipeline reads, in PokéAPI's own shape, so a pruned
# response and a fresh one read the same way. Pruning is idempotent.


def _dig(d, *keys):
    for k in keys:
        if not isinstance(d, dict):
            return None
        d = d.get(k)
    return d


def _english(items):
    return [x for x in items or [] if _dig(x, "language", "name") == "en"]


def _name_only(v):
    if isinstance(v, dict) and "name" in v:
        return {"name": v["name"]}
    if isinstance(v, list):
        return [_name_only(x) for x in v]
    return v


def _pokedex(v):
    return {
        "pokemon_entries": [
            {
                "entry_number": e["entry_number"],
                "pokemon_species": {"name": e["pokemon_species"]["name"]},
            }
            for e in v["pokemon_entries"]
        ]
    }


def _species(v):
    return {
        "names": _english(v.get("names")),
        "is_legendary": v.get("is_legendary", False),
        "is_mythical": v.get("is_mythical", False),
        "evolution_chain": {"url": _dig(v, "evolution_chain", "url")},
        "varieties": [
            {"is_default": x["is_default"], "pokemon": {"name": x["pokemon"]["name"]}}
            for x in v["varieties"]
        ],
    }


def _pokemon(v):
    s = v.get("sprites", {})
    return {
        "forms": [{"name": f["name"]} for f in v["forms"]],
        "sprites": {
            "front_default": s.get("front_default"),
            "front_female": s.get("front_female"),
            "other": {
                "official-artwork": {
                    "front_default": _dig(s, "other", "official-artwork", "front_default")
                },
                "home": {
                    "front_default": _dig(s, "other", "home", "front_default"),
                    "front_female": _dig(s, "other", "home", "front_female"),
                },
            },
        },
    }


def _form(v):
    return {
        "is_battle_only": v.get("is_battle_only", False),
        "is_mega": v.get("is_mega", False),
        "form_names": _english(v.get("form_names")),
        "sprites": {"front_default": _dig(v, "sprites", "front_default")},
    }


def _chain_node(node):
    # A step has ~29 condition fields, nearly all empty; empties are dropped, so
    # readers use .get().
    return {
        "species": {"name": node["species"]["name"]},
        "evolution_details": [
            {
                k: _name_only(x)
                for k, x in step.items()
                if x is not None and x != "" and x is not False and x != []
            }
            for step in node.get("evolution_details", [])
        ],
        "evolves_to": [_chain_node(c) for c in node.get("evolves_to", [])],
    }


def _named(v):
    return {"names": _english(v.get("names"))}


PRUNERS = {
    "pokedex": _pokedex,
    "pokemon-species": _species,
    "pokemon": _pokemon,
    "pokemon-form": _form,
    "evolution-chain": lambda v: {"chain": _chain_node(v["chain"])},
    "item": _named,
    "move": _named,
    "location": _named,
}


def prune(path, value):
    pruner = PRUNERS.get(path.split("/")[0])
    return pruner(value) if pruner else value
