"""Evolution lines, resolved per game and per form at build time.

Three things make this harder than walking PokeAPI's chain tree.

**A chain is not a line.** Eevee's chain holds eight species and Wooper's holds
three, but a Paldean Wooper's line is two of them. Which edges belong to a form
is decided by `required_pokemon_form` and `evolved_pokemon_form`, and neither is
a complete labelling: Wooper's step to Quagsire names no form at all, and means
the one that is not Paldean. So an ungated edge applies to a form unless some
sibling edge names that form, which is the whole rule and needs no notion of
which form is the "default" - a notion this project already knows to distrust,
because Xerneas's default form is battle-only.

**A step is not a condition.** One edge can carry seven of them, one per era:
Glaceon is a Sinnoh route, then a Unova cave, then a Kalos cave, then an Ice
Stone. `version_group` names the era a rule *starts* in, not the eras it covers,
and the rows are not in chronological order - Leafeon's Ice Stone row sits
before two older location rows. What picks the right one is `is_default`, which
marks the rule that stands unless a version group overrides it. Match the game's
own version groups first, fall back to the default row, and every one of the 529
edges resolves; none of them lacks a default.

**Forms are per-game and lines are not.** The four catalogues share one set of
chains, so this resolves every game's answer for every line and lets the UI
index in, rather than shipping the raw steps and making a frontend re-derive any
of the above.
"""

import json
import os

from .expand import display_name, species_name
from .pokeapi import get

_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
CATALOG_DIR = os.path.join(_ROOT, "data", "catalog")
OUT_PATH = os.path.join(_ROOT, "data", "evolutions.json")

# A game's own version groups, most specific first. The DLC carry real rules of
# their own - the Galarica Cuff, Kubfu's two towers, Applin's syrupy apple - so
# a game is its base group plus its expansions, not just its base group.
GAME_VERSION_GROUPS = {
    "sword-shield": ("sword-shield", "the-isle-of-armor", "the-crown-tundra"),
    "scarlet-violet": ("scarlet-violet", "the-teal-mask", "the-indigo-disk"),
    "legends-za": ("legends-za",),
    "legends-arceus": ("legends-arceus",),
}

# Triggers that are a whole condition by themselves. PokeAPI spells these as an
# enum member and nothing else - no level, no item, no count - so the English
# has to come from somewhere, and this is the smallest place it can come from.
# Each one is a plain reading of the trigger's own name; where a fixed number is
# part of the mechanic but absent from the data it is left out rather than
# invented.
TRIGGER_TEXT = {
    "trade": "Trade",
    "shed": "Level up with a spare party slot and a spare Poké Ball",
    "three-critical-hits": "Land three critical hits in one battle",
    "three-defeated-bisharp": "Defeat three Bisharp",
    "meltan-candies": "Collect Meltan Candy",
    "gimmighoul-coins": "Collect Gimmighoul Coins",
    "spin": "Spin while holding the Sweet",
    "tower-of-darkness": "Train in the Tower of Darkness",
    "tower-of-waters": "Train in the Tower of Waters",
}

TIME_OF_DAY = {
    "day": "during the day",
    "night": "at night",
    "dusk": "at dusk",
    "full-moon": "under a full moon",
}

# Tyrogue, and the only place a stat comparison decides anything.
PHYSICAL_STATS = {
    1: "Attack above Defense",
    0: "Attack equal to Defense",
    -1: "Attack below Defense",
}

GENDER_TEXT = {1: "Female only", 2: "Male only"}


def titleise(slug):
    return " ".join(p.capitalize() for p in slug.split("-"))


def _named(kind, slug):
    """A resource's English name, or its slug made presentable.

    Fetched names are preferred because a slug cannot be title-cased back into
    "Mt. Coronet" or "Poké Ball". The fallback is still here because a cache
    built before those were fetched should degrade rather than crash.
    """
    try:
        names = get(f"{kind}/{slug}").get("names") or []
    except Exception:  # noqa: BLE001 - a missing name is not a missing evolution
        return titleise(slug)
    for item in names:
        if item.get("language", {}).get("name") == "en":
            return item["name"]
    return titleise(slug)


def _slug(step, field):
    value = step.get(field)
    return value["name"] if isinstance(value, dict) else value


def describe(step):
    """One evolution step as a line someone can act on.

    The trigger leads and the conditions follow it, in the order they are worth
    reading: what you do, then what you need, then where and when.
    """
    trigger = _slug(step, "trigger")
    level = step.get("min_level")

    if trigger in ("level-up", "in-battle-level-up"):
        head = f"Level {level}" if level else "Level up"
        if trigger == "in-battle-level-up":
            head += " in battle"
    elif trigger == "use-item":
        head = f"Use {_named('item', _slug(step, 'item'))}"
    elif trigger in ("use-move", "strong-style-move", "agile-style-move"):
        style = {"strong-style-move": " in Strong Style",
                 "agile-style-move": " in Agile Style"}.get(trigger, "")
        head = f"Use {_named('move', _slug(step, 'used_move'))}{style}"
        count = step.get("min_move_count")
        if count:
            head += f" {count} times"
    elif trigger in ("recoil-damage", "take-damage"):
        kind = "recoil " if trigger == "recoil-damage" else ""
        taken = step.get("min_damage_taken")
        head = f"Take {taken} {kind}damage" if taken else f"Take {kind}damage"
    else:
        head = TRIGGER_TEXT.get(trigger, titleise(trigger or "evolve"))

    parts = [head]

    if step.get("trade_species"):
        parts.append(f"for {species_name(_slug(step, 'trade_species'))}")
    if step.get("held_item"):
        parts.append(f"holding {_named('item', _slug(step, 'held_item'))}")
    if step.get("known_move"):
        parts.append(f"knowing {_named('move', _slug(step, 'known_move'))}")
    if step.get("known_move_type"):
        parts.append(f"knowing a {titleise(_slug(step, 'known_move_type'))}-type move")
    if step.get("min_happiness"):
        parts.append("with high friendship")
    if step.get("min_beauty"):
        parts.append("with high Beauty")
    if step.get("min_affection"):
        parts.append(f"with {step['min_affection']} affection hearts")
    if step.get("min_steps"):
        parts.append(f"after walking {step['min_steps']} steps")
    if step.get("relative_physical_stats") is not None:
        parts.append(PHYSICAL_STATS[step["relative_physical_stats"]])
    if step.get("party_species"):
        parts.append(f"with {species_name(_slug(step, 'party_species'))} in the party")
    if step.get("party_type"):
        parts.append(f"with a {titleise(_slug(step, 'party_type'))}-type in the party")
    if step.get("allowed_natures"):
        # Toxel, and nothing else. Thirteen natures do not fit "with a ...
        # nature" - the article alone gets it wrong - so a list gets a list.
        natures = sorted(titleise(n["name"]) for n in step["allowed_natures"])
        parts.append(f"with a {natures[0]} nature" if len(natures) == 1
                     else f"with any of these natures: {', '.join(natures)}")
    if step.get("location"):
        parts.append(f"at {_named('location', _slug(step, 'location'))}")
    elif step.get("near_special_rock"):
        parts.append("near a special rock")
    if step.get("region"):
        parts.append(f"in {titleise(_slug(step, 'region'))}")
    if step.get("time_of_day"):
        parts.append(TIME_OF_DAY[step["time_of_day"]])
    if step.get("needs_overworld_rain"):
        parts.append("while it is raining")
    if step.get("turn_upside_down"):
        parts.append("with the console upside down")
    if step.get("needs_multiplayer"):
        parts.append("with another player")
    if step.get("gender"):
        parts.append(GENDER_TEXT[step["gender"]])

    # The expression itself is a stack machine over a hidden value and there is
    # nothing a player can do about it; the odds are the only actionable part.
    chance = (step.get("condition_expression") or {}).get("percentage_chance")
    if chance is not None and chance != 100:
        parts.append(f"{chance}% chance")

    return ", ".join(parts)


def _hisui_trade(step):
    """What a trade evolution is in Hisui, where nobody can trade.

    Legends Arceus has no link trading, so every evolution the rest of the
    series does by trading is done there with an item: the one the Pokemon
    would otherwise have had to hold, or a Linking Cord when it would have held
    nothing. PokeAPI records none of this - it has no Hisui row for a single one
    of the 28 trade steps, so the default row stands and tells a Hisui player to
    do the one thing the game does not let them do.

    Applied as a rule rather than a table because it is one: it is the same
    substitution for all 28, and a table would only be a list of the names the
    step already carries.
    """
    held = step.get("held_item")
    item = _named("item", held["name"]) if held else "a Linking Cord"
    return f"Use {item}"


def _form(species, form):
    """A gate naming a species' own base form, read as the gate it is: none.

    Upstream uses both spellings inside a single chain - Pichu's step produces
    an ungated Pikachu, while Raichu's two steps are gated to the form
    `pikachu` - and the difference means nothing, because every Pikachu is a
    `pikachu`. Left alone it splits one Pokemon into two nodes, and a walk that
    arrives at the ungated one finds no way out to Raichu.

    Only the base slug is folded away: `raichu-alola` is a different Pokemon
    from an unnamed Raichu and stays one.
    """
    return None if form == species else form


def _edges(chain):
    """A chain's edges, one per (source, gate, target, result), rows grouped.

    Grouped rather than flat because the rows of one edge are the same evolution
    described for different eras, while two rows that differ by gate or result
    are two different evolutions: Kubfu's towers, Poltchageist's two teacups.
    """
    grouped = {}
    order = []

    def walk(node):
        for child in node.get("evolves_to", []):
            for step in child.get("evolution_details", []):
                src, dst = node["species"]["name"], child["species"]["name"]
                key = (src, _form(src, _slug(step, "required_pokemon_form")),
                       dst, _form(dst, _slug(step, "evolved_pokemon_form")))
                if key not in grouped:
                    grouped[key] = []
                    order.append(key)
                grouped[key].append(step)
            walk(child)

    walk(chain)
    return [(key, grouped[key]) for key in order]


def _conditions(rows):
    """Each game's answer for one edge.

    A game's own version groups win; otherwise the default row stands. More than
    one row can match - Sun/Moon lists two magnetic caves - so this keeps them
    all rather than picking one arbitrarily.
    """
    out = {}
    for game, groups in GAME_VERSION_GROUPS.items():
        matched = [r for r in rows if _slug(r, "version_group") in groups]
        inherited = not matched
        if inherited:
            matched = [r for r in rows if r.get("is_default")]
        out[game] = [
            _hisui_trade(r)
            if (inherited and game == "legends-arceus"
                and _slug(r, "trigger") == "trade")
            else describe(r)
            for r in matched]
    return out


def _node(species, form):
    """How an endpoint is labelled when nothing else knows about it.

    An evolution can point out of the game you are looking at - Applin is in one
    catalogue and Dipplin in none - so the name travels with the edge rather
    than being looked up in a catalogue that may not hold it.
    """
    return {"species": species, "form": form,
            "name": display_name(species, form or species, None)}


def line_edges(edges, species, form):
    """The indices of the edges that belong to one form's line.

    Walks outwards from the form in both directions, because the line is the
    whole family and not the half of it you have not reached yet: clicking
    Gallade has to show Ralts, and clicking Glaceon has to show all seven of its
    siblings. Which edges are followed is the form rule - a gated edge belongs
    to the form it names, an ungated one to every form no sibling edge names.
    """
    gates_out, results_in = {}, {}
    for src, gate, dst, result in (k for k, _ in edges):
        gates_out.setdefault(src, set()).add(gate)
        results_in.setdefault(dst, set()).add(result)

    found, seen, queue = set(), set(), [(species, form)]
    while queue:
        node = queue.pop(0)
        if node in seen:
            continue
        seen.add(node)
        here, shape = node

        for i, ((src, gate, dst, result), _) in enumerate(edges):
            if src == here and (gate == shape or
                                (gate is None and shape not in gates_out[src])):
                found.add(i)
                queue.append((dst, result))
            if dst == here and (result == shape or
                                (result is None and shape not in results_in[dst])):
                found.add(i)
                queue.append((src, gate))

    return sorted(found)


def _catalog_forms():
    """Every (species, form) the catalogues hold, deduplicated across games."""
    pairs = set()
    for fname in sorted(os.listdir(CATALOG_DIR)):
        if not fname.endswith(".json"):
            continue
        with open(os.path.join(CATALOG_DIR, fname), encoding="utf-8") as f:
            for entry in json.load(f)["entries"]:
                pairs.add((entry["species"], entry["form"]))
    return sorted(pairs)


def build():
    """The evolution file: chains, and each catalogue form's line through one."""
    chains, index, lines = [], {}, {}

    for species, form in _catalog_forms():
        url = get(f"pokemon-species/{species}").get("evolution_chain") or {}
        url = url.get("url")
        if not url:
            continue
        try:
            raw = get(url.replace("https://pokeapi.co/api/v2/", ""))
        except Exception:  # noqa: BLE001 - a chain that will not load is not a crash
            continue

        if url not in index:
            edges = _edges(raw["chain"])
            index[url] = len(chains)
            chains.append({"_edges": edges, "edges": [
                {"from": _node(src, gate), "to": _node(dst, result),
                 "conditions": _conditions(rows)}
                for (src, gate, dst, result), rows in edges]})

        chain = chains[index[url]]
        picked = line_edges(chain["_edges"], species, form)
        # A form with no edges of its own has no line worth a panel - Eternal
        # Flower Floette is in a chain of six and evolves from and into nothing.
        if picked:
            lines[form] = {"chain": index[url], "edges": picked}

    for chain in chains:
        del chain["_edges"]

    return {"games": sorted(GAME_VERSION_GROUPS), "chains": chains, "lines": lines}


def save():
    data = build()
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    return OUT_PATH, data
