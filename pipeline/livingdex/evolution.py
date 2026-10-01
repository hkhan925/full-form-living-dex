"""Every catalogue form's evolution line, answered per game.

Three things make this more than walking PokéAPI's chain tree:

- A chain is not a line. Paldean Wooper shares a chain with Quagsire but its
  line is Wooper -> Clodsire. An edge gated to a form (`required_pokemon_form`,
  `evolved_pokemon_form`) belongs to that form; an ungated edge belongs to every
  form that no sibling edge names, except where rules.json says every form
  takes it (each Burmy cloak becomes Mothim).
- An edge has one row per era, and rows are not in chronological order. A
  game's own version groups win; otherwise the row marked `is_default` stands.
- Legends Arceus has no trading, and PokéAPI has no Hisui row for any trade
  evolution, so there a trade becomes "Use <held item>" or a Linking Cord.

The output is data/evolutions/<game>.json: the chains of edges the game's forms
use, each edge with that game's conditions, and for each form the indices of the
edges in its line.
"""

from .catalog import GAMES
from .names import display_name, resource_name, species_name, titleise
from .pokeapi import get
from .rules import shared_evolutions

VERSION_GROUPS = {
    "sword-shield": ("sword-shield", "the-isle-of-armor", "the-crown-tundra"),
    "scarlet-violet": ("scarlet-violet", "the-teal-mask", "the-indigo-disk"),
    "legends-za": ("legends-za",),
    "legends-arceus": ("legends-arceus",),
    # Upstream has no BDSP rows; the remake keeps Diamond/Pearl's methods.
    "brilliant-diamond-shining-pearl": ("brilliant-diamond-and-shining-pearl", "diamond-pearl"),
    "lets-go": ("lets-go-pikachu-lets-go-eevee",),
    "ultra-sun-ultra-moon": ("ultra-sun-ultra-moon", "sun-moon"),
    "sun-moon": ("sun-moon", "ultra-sun-ultra-moon"),
    "omega-ruby-alpha-sapphire": ("omega-ruby-alpha-sapphire", "x-y"),
    "x-y": ("x-y", "omega-ruby-alpha-sapphire"),
    "black-2-white-2": ("black-2-white-2", "black-white"),
    "black-white": ("black-white", "black-2-white-2"),
    "heartgold-soulsilver": ("heartgold-soulsilver", "platinum", "diamond-pearl"),
    "platinum": ("platinum", "diamond-pearl", "heartgold-soulsilver"),
    "diamond-pearl": ("diamond-pearl", "platinum", "heartgold-soulsilver"),
    # Upstream marks older methods on whichever game of a generation had them first.
    "emerald": ("emerald", "ruby-sapphire", "firered-leafgreen"),
    "firered-leafgreen": ("firered-leafgreen", "ruby-sapphire", "emerald"),
    "ruby-sapphire": ("ruby-sapphire", "emerald", "firered-leafgreen"),
    "gold-silver-crystal": ("gold-silver", "crystal"),
    "red-blue-yellow": ("red-blue", "yellow"),
    # HOME evolves nothing, so it shows each edge's current method.
    "home": (),
}
assert set(VERSION_GROUPS) == set(GAMES)

# Triggers that are a whole condition by themselves.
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
PHYSICAL_STATS = {
    1: "Attack above Defense",
    0: "Attack equal to Defense",
    -1: "Attack below Defense",
}
GENDER_TEXT = {1: "Female only", 2: "Male only"}


def _slug(step, field):
    value = step.get(field)
    return value["name"] if isinstance(value, dict) else value


def describe(step):
    """One evolution row as an instruction: what to do, then what you need,
    then where and when."""
    trigger = _slug(step, "trigger")
    level = step.get("min_level")

    if trigger in ("level-up", "in-battle-level-up"):
        head = f"Level {level}" if level else "Level up"
        if trigger == "in-battle-level-up":
            head += " in battle"
    elif trigger == "use-item":
        head = f"Use {resource_name('item', _slug(step, 'item'))}"
    elif trigger in ("use-move", "strong-style-move", "agile-style-move"):
        style = {
            "strong-style-move": " in Strong Style",
            "agile-style-move": " in Agile Style",
        }.get(trigger, "")
        head = f"Use {resource_name('move', _slug(step, 'used_move'))}{style}"
        if step.get("min_move_count"):
            head += f" {step['min_move_count']} times"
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
        parts.append(f"holding {resource_name('item', _slug(step, 'held_item'))}")
    if step.get("known_move"):
        parts.append(f"knowing {resource_name('move', _slug(step, 'known_move'))}")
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
        natures = sorted(titleise(n["name"]) for n in step["allowed_natures"])
        parts.append(
            f"with a {natures[0]} nature"
            if len(natures) == 1
            else f"with any of these natures: {', '.join(natures)}"
        )
    if step.get("location"):
        parts.append(f"at {resource_name('location', _slug(step, 'location'))}")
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
    chance = (step.get("condition_expression") or {}).get("percentage_chance")
    if chance is not None and chance != 100:
        parts.append(f"{chance}% chance")
    return ", ".join(parts)


def _hisui_trade(step):
    held = step.get("held_item")
    return f"Use {resource_name('item', held['name']) if held else 'a Linking Cord'}"


def _conditions(rows):
    """Each game's conditions for one edge. Several rows can match (Sun/Moon
    lists two magnetic caves), so all are kept."""
    out = {}
    for game, groups in VERSION_GROUPS.items():
        matched = [r for r in rows if _slug(r, "version_group") in groups]
        inherited = not matched
        if inherited:
            matched = [r for r in rows if r.get("is_default")]
        out[game] = [
            _hisui_trade(r)
            if inherited and game == "legends-arceus" and _slug(r, "trigger") == "trade"
            else describe(r)
            for r in matched
        ]
    return out


def _edges(chain, forms=frozenset()):
    """A chain's edges keyed (source, gate, target, result), rows grouped.

    Rows of one key are the same evolution in different eras; different keys
    are different evolutions (Kubfu's two towers). A gate naming the species'
    own base slug is no gate: upstream writes Pikachu both ways in one chain.
    A shared evolution becomes one edge per catalogue form of its source.
    """
    grouped = {}

    def form(species, value):
        return None if value == species else value

    def walk(node):
        for child in node.get("evolves_to", []):
            src, dst = node["species"]["name"], child["species"]["name"]
            for step in child.get("evolution_details", []):
                key = (
                    src,
                    form(src, _slug(step, "required_pokemon_form")),
                    dst,
                    form(dst, _slug(step, "evolved_pokemon_form")),
                )
                grouped.setdefault(key, []).append(step)
            walk(child)

    walk(chain)
    for (src, gate, dst, result), rows in list(grouped.items()):
        if gate is not None or result is not None or dst not in shared_evolutions(src):
            continue
        del grouped[(src, gate, dst, result)]
        for species, form in sorted(forms):
            if species == src:
                kept = dst + form.removeprefix(src)
                grouped[(src, form, dst, kept if (dst, kept) in forms else None)] = rows
    return list(grouped.items())


def line_edges(edges, species, form):
    """Indices of the edges in one form's line, walked both ways from it, so
    Gallade shows Ralts and Glaceon shows its seven siblings."""
    gates_out, results_in = {}, {}
    for src, gate, dst, result in (key for key, _ in edges):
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
            if src == here and (gate == shape or (gate is None and shape not in gates_out[src])):
                found.add(i)
                queue.append((dst, result))
            if dst == here and (
                result == shape or (result is None and shape not in results_in[dst])
            ):
                found.add(i)
                queue.append((src, gate))
    return sorted(found)


def _node(species, form):
    # The name travels with the edge: an evolution can leave the catalogue
    # (Applin is in one, Dipplin in none).
    return {"species": species, "form": form, "name": display_name(species, form or species, None)}


def build(forms):
    """Every game's conditions for a set of (species, form) pairs. `for_game`
    cuts one game's file from it."""
    forms = set(forms)
    chains, index, lines = [], {}, {}
    for species, form in sorted(forms):
        url = (get(f"pokemon-species/{species}").get("evolution_chain") or {}).get("url")
        if not url:
            continue
        if url not in index:
            edges = _edges(get(url)["chain"], forms)
            index[url] = len(chains)
            chains.append(
                (
                    edges,
                    {
                        "edges": [
                            {
                                "from": _node(src, gate),
                                "to": _node(dst, result),
                                "conditions": _conditions(rows),
                            }
                            for (src, gate, dst, result), rows in edges
                        ]
                    },
                )
            )
        picked = line_edges(chains[index[url]][0], species, form)
        # No edges means no line: Eternal Flower Floette evolves neither way.
        if picked:
            lines[form] = {"chain": index[url], "edges": picked}
    return {"chains": [published for _, published in chains], "lines": lines}


def for_game(evolutions, game, forms):
    """One game's file: the lines of its forms, the chains they point at, and
    only its own conditions. A line keeps steps that leave the game."""
    chains, index, lines = [], {}, {}
    for form, line in evolutions["lines"].items():
        if form not in forms:
            continue
        if line["chain"] not in index:
            index[line["chain"]] = len(chains)
            edges = evolutions["chains"][line["chain"]]["edges"]
            chains.append({"edges": [{**e, "conditions": e["conditions"][game]} for e in edges]})
        lines[form] = {"chain": index[line["chain"]], "edges": line["edges"]}
    return {"chains": chains, "lines": lines}
