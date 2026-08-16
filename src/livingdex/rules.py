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


def _load():
    global _rules
    if _rules is None:
        with open(RULES_PATH, encoding="utf-8") as f:
            _rules = json.load(f)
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
    allow = _load()["variety_allowlist"]
    return allow.get(species) if species in allow and species != "_comment" else None


def game_form_allowlist(dex_name, species):
    """Per-game form restriction, or None if unrestricted."""
    return _load()["game_forms"].get(dex_name, {}).get(species)
