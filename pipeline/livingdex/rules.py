"""Accessors for rules.json, never_shiny.json and gender_differences.json: facts
about what each game contains."""

import json

from .paths import FORM_DIFFERENCES, GENDER_DIFFERENCES, NEVER_SHINY, RULES

_rules = None


def _strip_comments(value):
    if isinstance(value, dict):
        return {k: _strip_comments(v) for k, v in value.items() if k != "_comment"}
    return value


def _load():
    global _rules
    if _rules is None:
        _rules = _strip_comments(json.loads(RULES.read_text("utf-8")))
        # An exclusion "@alola" stands for every form in that group.
        groups = _rules["form_groups"]
        for game, forms in _rules["game_exclusions"].items():
            _rules["game_exclusions"][game] = [
                f for name in forms for f in (groups[name[1:]] if name[0] == "@" else [name])
            ]
    return _rules


def variety_allowed(name):
    return not any(s in name for s in _load()["variety_exclusions"]["substrings"])


def form_allowed(name):
    return not any(s in name for s in _load()["form_exclusions"]["substrings"])


def collapses_to_default(species):
    return species in _load()["collapse_to_default"]["species"]


def variety_allowlist(species):
    """Varieties kept for this species in every game, or None for all."""
    return _load()["variety_allowlist"].get(species)


def game_form_allowlist(dex, species):
    """Forms of this species obtainable in this dex, or None for all."""
    return _load()["game_forms"].get(dex, {}).get(species)


def game_includes(game, name):
    """True if this game holds a variety or form the global exclusions drop."""
    return name in _load()["game_inclusions"].get(game, ())


def game_excludes(game, form):
    """True if this game's save cannot hold the form at all."""
    return form in _load()["game_exclusions"].get(game, ())


def shows_gender(game):
    """False for games that draw both genders alike (before Gen 4)."""
    return game not in _load()["no_gender_differences"]["games"]


def reducible_set(species):
    return _load()["reducible_sets"].get(species)


def appendix_varieties(dex):
    return set(_load()["appendix"].get(dex, []))


def all_appendix_varieties():
    return {v for vs in _load()["appendix"].values() for v in vs}


def shared_evolutions(species):
    """Species every form of this one evolves into, keeping its form."""
    return _load()["shared_evolutions"].get(species, ())


def needs_outside_help(game, form):
    """True if the game holds the form but can't get it on its own."""
    return form in _load()["outside_help"].get(game, ())


def is_gift(game, form):
    """True if the form only ever came from an event distribution."""
    return form in _load()["gifts"].get(game, ())


def undexed_species(game):
    """Species the game holds that none of its dexes number."""
    return _load()["undexed"].get(game, ())


def regional_evolution(game, form):
    """ "Galarian" for Perrserker outside Sword/Shield; None in its own region's game."""
    for region, group in _load()["regional_evolutions"].items():
        if form in group["forms"] and game != group["game"]:
            return region
    return None


def undexed_legendaries(game):
    """Legendaries the game holds that no dex numbers and no family places."""
    return _load()["undexed_legendaries"].get(game, ())


def changes_form(species):
    """True if the Pokémon switches between its forms in any game that holds it."""
    return species in _load()["form_changes"]["species"]


_never_shiny = None


def never_shiny(game, form):
    """No legal shiny of the form exists for the game's save (never_shiny.json)."""
    global _never_shiny
    if _never_shiny is None:
        _never_shiny = {
            g: set(f)
            for g, f in _strip_comments(json.loads(NEVER_SHINY.read_text("utf-8"))).items()
        }
    return form in _never_shiny[game]


_gender_differences = None


def sex_of(form, gender):
    """("M" or "F", the key gender_differences.json uses) for an entry that is one
    of a species' two looks by sex, else None. Most are a flag on one form; for
    Meowstic, Pyroar and the like each sex is a form of its own."""
    if gender:
        return gender, form
    for suffix, sex in (("-male", "M"), ("-female", "F")):
        if form.endswith(suffix):
            return sex, form.removesuffix(suffix)
    return None


def gender_difference(key):
    """{"M": what the male looks like, "F": the female, optionally "back": the
    archive file of each one's back view} (gender_differences.json)."""
    global _gender_differences
    if _gender_differences is None:
        _gender_differences = _strip_comments(json.loads(GENDER_DIFFERENCES.read_text("utf-8")))
    return _gender_differences[key]


_form_differences = None


def form_differences():
    """{species: {form: {"note", optional "back", "height"}}} for the species
    whose forms look alike from the front (form_differences.json)."""
    global _form_differences
    if _form_differences is None:
        _form_differences = _strip_comments(json.loads(FORM_DIFFERENCES.read_text("utf-8")))
    return _form_differences
