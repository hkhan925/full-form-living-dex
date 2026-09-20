"""Shrink the PokeAPI cache to the fields this project actually reads.

A raw PokeAPI dump is ~179 MB, almost all of it move lists, stat blocks, game
indices and per-generation sprite sets we never touch. Keeping only the fields
the expansion rules consult makes the snapshot small enough to commit, which is
what keeps builds reproducible and instant.

Run after any build that fetched new resources.
"""

import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "data", "pokeapi-cache.json")


def dig(d, *path):
    for k in path:
        if not isinstance(d, dict):
            return None
        d = d.get(k)
    return d


def prune_pokedex(v):
    return {"pokemon_entries": [
        {"entry_number": e["entry_number"],
         "pokemon_species": {"name": e["pokemon_species"]["name"]}}
        for e in v.get("pokemon_entries", [])]}


def english(items):
    """The English entries of a localised name list, in PokeAPI's own shape.

    Kept as a list rather than a bare string so a pruned response and a freshly
    fetched one read the same way - the cache is transparent to callers, and it
    would stop being so the moment the shape diverged.
    """
    return [x for x in items or [] if dig(x, "language", "name") == "en"]


def prune_species(v):
    return {
        "names": english(v.get("names")),
        "is_legendary": v.get("is_legendary", False),
        "is_mythical": v.get("is_mythical", False),
        "has_gender_differences": v.get("has_gender_differences", False),
        "evolution_chain": {"url": dig(v, "evolution_chain", "url")},
        "varieties": [{"is_default": x.get("is_default", False),
                       "pokemon": {"name": x["pokemon"]["name"]}}
                      for x in v.get("varieties", [])],
    }


def prune_pokemon(v):
    s = v.get("sprites", {})
    return {
        "forms": [{"name": f["name"]} for f in v.get("forms", [])],
        "sprites": {
            "front_default": s.get("front_default"),
            "front_female": s.get("front_female"),
            "other": {
                "official-artwork": {
                    "front_default": dig(s, "other", "official-artwork", "front_default")},
                "home": {
                    "front_default": dig(s, "other", "home", "front_default"),
                    "front_female": dig(s, "other", "home", "front_female")},
            },
        },
    }


def prune_form(v):
    return {
        "is_battle_only": v.get("is_battle_only", False),
        "is_mega": v.get("is_mega", False),
        "form_order": v.get("form_order"),
        "form_name": v.get("form_name"),
        "form_names": english(v.get("form_names")),
        "sprites": {"front_default": dig(v, "sprites", "front_default")},
    }


def name_only(v):
    """A linked resource reduced to its name, through lists and past nulls.

    Half of an evolution step's fields are {name, url} links and the URL is
    never read - the name is the identifier everywhere else in this project.
    """
    if isinstance(v, dict) and "name" in v:
        return {"name": v["name"]}
    if isinstance(v, list):
        return [name_only(x) for x in v]
    return v


def prune_step(det):
    """One evolution step, with the fields it does not use left out.

    A step carries 29 condition fields and almost every one of them is null on
    almost every step - 564 steps times 29 mostly-empty fields is a third of a
    megabyte of `"min_beauty":null`. Empties are dropped rather than kept,
    which means readers must use .get() - and they must anyway, because a
    freshly fetched step spells the same absence as an explicit null.
    """
    return {k: name_only(v) for k, v in det.items()
            if v is not None and v != "" and v is not False and v != []}


def prune_chain_node(node):
    return {"species": {"name": node["species"]["name"]},
            "evolution_details": [prune_step(d)
                                  for d in node.get("evolution_details", [])],
            "evolves_to": [prune_chain_node(c) for c in node.get("evolves_to", [])]}


def prune_evolution_chain(v):
    return {"chain": prune_chain_node(v["chain"])}


def prune_named(v):
    """A resource kept only for what it is called.

    Items, moves and locations are fetched for one reason: an evolution
    condition names them, and "Mt. Coronet" is not something a slug can be
    title-cased back into.
    """
    return {"names": english(v.get("names"))}


PRUNERS = {
    "item": prune_named,
    "move": prune_named,
    "location": prune_named,
    "pokedex": prune_pokedex,
    "pokemon-species": prune_species,
    "pokemon": prune_pokemon,
    "pokemon-form": prune_form,
    "evolution-chain": prune_evolution_chain,
}


def main():
    before = os.path.getsize(CACHE) / 1e6
    with open(CACHE, encoding="utf-8") as f:
        store = json.load(f)

    out, skipped = {}, 0
    for path, value in store.items():
        kind = path.split("/")[0]
        pruner = PRUNERS.get(kind)
        if pruner is None:
            skipped += 1
            continue
        try:
            out[path] = pruner(value)
        except (KeyError, TypeError):
            skipped += 1

    with open(CACHE, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"), sort_keys=True)

    after = os.path.getsize(CACHE) / 1e6
    print(f"{len(out)} resources kept, {skipped} dropped")
    print(f"{before:.1f} MB -> {after:.1f} MB ({after / before:.1%})")


if __name__ == "__main__":
    main()
