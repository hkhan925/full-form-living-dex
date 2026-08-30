"""Per-game preferences that decide which candidate entries become slots.

These are preferences, not facts. What a game *contains* lives in
data/rules.json; what a particular player wants to *collect* lives here. Keeping
them apart matters, because the first is discoverable and the second is taste.

Settings are per game on purpose - DLC repeats only exist for Sword/Shield and
Scarlet/Violet, Unown only matters in Legends Arceus, and each game's dex has its
own shape. One global set of preferences would force unrelated games to agree.
"""

REDUCE_RANK = {"one": 0, "reduced": 1, "all": 2}

DEFAULTS = {
    # A legendary occupies as many slots as it can be caught times per save,
    # which is one. "all" opts in to every form instead.
    "legendary_forms": "one",
    # Every gender difference, however subtle, gets its own slot.
    "gender_differences": True,
    # A species in the base dex and both DLC dexes gets a slot in each.
    "dlc_repeats": True,
    # Storable but outside the numbered sequence - Eternal Flower Floette.
    "appendix": False,
    # Only sets big enough to be a real decision are dialled down here.
    "reduce": {"alcremie": "all", "unown": "all", "vivillon": "all"},
    "offset_boxes": 0,
}


def defaults():
    """A fresh copy - callers mutate these."""
    out = dict(DEFAULTS)
    out["reduce"] = dict(DEFAULTS["reduce"])
    return out


def merge(overrides=None):
    """Defaults with overrides applied, validated."""
    s = defaults()
    for key, value in (overrides or {}).items():
        if key == "reduce":
            s["reduce"].update(value)
        elif key in s:
            s[key] = value
        else:
            raise ValueError(f"unknown setting '{key}'")

    if s["legendary_forms"] not in ("one", "all"):
        raise ValueError("legendary_forms must be 'one' or 'all'")
    for species, level in s["reduce"].items():
        if level not in REDUCE_RANK:
            raise ValueError(f"reduce.{species} must be one of {sorted(REDUCE_RANK)}")
    if s["offset_boxes"] < 0:
        raise ValueError("offset_boxes cannot be negative")
    return s


def includes(entry, s):
    """Whether one catalogue entry earns a slot under these settings.

    Mirrored by `includes` in web/src/selection.ts; tests/test_conformance.py
    pins the two implementations together.
    """
    if entry["appendix"] and not s["appendix"]:
        return False
    if entry["legendary_alt"] and s["legendary_forms"] != "all":
        return False
    if entry["gender"] == "F" and not s["gender_differences"]:
        return False
    if entry["repeat"] and not s["dlc_repeats"]:
        return False
    reducible = entry["reducible"]
    if reducible:
        level = s["reduce"].get(reducible, "all")
        if entry["reduce_rank"] > REDUCE_RANK[level]:
            return False
    return True
