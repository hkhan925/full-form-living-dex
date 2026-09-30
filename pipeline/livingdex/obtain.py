"""How a game gives each form, for the details panel: the methods its encounter
tables list (encounters.json), else evolving from a form it gives, else
breeding one, else changing a form it gives into this one."""

import json

from . import rules
from .paths import ENCOUNTERS

DIRECT = ("wild", "raid", "gift", "trade")
# Games with a nursery or picnic basket, where an egg keeps its mother's form.
BREEDS = {"scarlet-violet", "sword-shield", "brilliant-diamond-shining-pearl"}
BREEDS |= {"firered-leafgreen", "ruby-sapphire"}

_encounters = None


def direct(game):
    """{form: [methods]} from the game's own encounter tables."""
    global _encounters
    if _encounters is None:
        _encounters = json.loads(ENCOUNTERS.read_text("utf-8"))
    found = {}
    for method in DIRECT:
        for form in _encounters.get(game, {}).get(method, ()):
            found.setdefault(form, []).append(method)
    return found


def _matches(node, species, form):
    # A formless node is every form of its species.
    return node["form"] == form if node["form"] else node["species"] == species


def methods(game, catalog, evolutions):
    """{form: [methods]} for every form of the catalogue the game gives itself.
    A form it gets only with outside help has none; the app says so instead."""
    forms = {e["form"]: e["species"] for s in catalog["sections"] for e in s["entries"]}
    forms = {f: sp for f, sp in forms.items() if not rules.needs_outside_help(game, f)}
    found = {f: m for f, m in direct(game).items() if f in forms}

    def line(form):
        entry = evolutions["lines"].get(form)
        if not entry:
            return []
        edges = evolutions["chains"][entry["chain"]]["edges"]
        return [edges[i] for i in entry["edges"]]

    def givers(node):
        return [f for f, sp in forms.items() if f in found and _matches(node, sp, f)]

    # Evolving and breeding can chain (a bred baby evolves), so run to a fixed point.
    changed = True
    while changed:
        changed = False
        for form, species in forms.items():
            if form in found:
                continue
            steps = line(form)
            into = [e for e in steps if _matches(e["to"], species, form)]
            if any(givers(e["from"]) for e in into):
                found[form] = ["evolve"]
            elif game in BREEDS and not into and steps and _bred_from(form, forms, found, line):
                found[form] = ["breed"]
            elif rules.changes_form(species) and any(
                sp == species and f in found for f, sp in forms.items()
            ):
                found[form] = ["change"]
            else:
                continue
            changed = True
    return found


def _bred_from(base, forms, found, line):
    """True if a form the game gives lays this one: it descends from this form's
    own first step, so the egg keeps the form (a Galarian Meowth from Perrserker)."""
    own = [e for e in line(base) if _matches(e["from"], forms[base], base)]
    return any(f in found and any(e in line(f) for e in own) for f in forms)
