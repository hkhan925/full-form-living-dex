"""Form rules, loaded from data/rules.json.

The rules are deliberately data rather than code. Per-game form availability is
the main correctness surface of this project and it can only be established by
checking against a dex someone has physically built, so it needs to be editable
without touching Python.
"""

import json
import os

_ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RULES_PATH = os.path.join(_ROOT, "data", "rules.json")

_rules = None


def _strip_comments(value):
    """Drop the _comment keys used to document rules.json in place."""
    if isinstance(value, dict):
        return {k: _strip_comments(v) for k, v in value.items() if k != "_comment"}
    return value


def _load():
    global _rules
    if _rules is None:
        with open(RULES_PATH, encoding="utf-8") as f:
            _rules = _strip_comments(json.load(f))
    return _rules


def variety_allowed(name):
    subs = _load()["variety_exclusions"]["substrings"]
    return not any(s in name for s in subs)


def form_allowed(name):
    subs = _load()["form_exclusions"]["substrings"]
    return not any(s in name for s in subs)


def collapses_to_default(species):
    return species in _load()["collapse_to_default"]["species"]


def variety_allowlist(species):
    """Global per-species variety restriction, or None if unrestricted."""
    return _load()["variety_allowlist"].get(species)


def game_form_allowlist(dex_name, species):
    """Per-game form restriction, or None if unrestricted."""
    return _load()["game_forms"].get(dex_name, {}).get(species)


def reducible_set(species):
    """Config for a form set large enough to be worth dialling down, or None."""
    sets = _load()["reducible_sets"]
    return sets.get(species)


def reducible_species():
    return sorted(_load()["reducible_sets"])


def appendix_varieties(dex_name):
    """Varieties that belong after the numbered sequence in this dex."""
    return _load()["appendix"].get(dex_name, [])


def all_appendix_varieties():
    """Every appendix variety in any dex - used to keep them out of dexes where
    they are not obtainable, since they are no longer blanket-excluded."""
    return {v for vs in _load()["appendix"].values() for v in vs}
