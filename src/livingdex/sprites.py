"""Sprite resolution for a box entry.

Asset coverage is inverted from need: variety-level entries (Galarian Slowbro,
Squawkabilly's plumages) have official artwork and HOME renders, while the
cosmetic sub-forms that make this project hard - Furfrou's 10 trims, Alcremie's
63 creams - carry only a small pixel sprite. Female entries never reach artwork
at all: upstream has no female official artwork at any path, so the best they
can do here is a HOME render.

The fallback chain is resolved here, at build time, so a frontend never has to
rediscover it. Each entry records which tier it landed on.

Four entries are not resolved from this chain, because for them it succeeds on
the wrong picture rather than failing; see livingdex.overrides.
"""


def _dig(d, *path):
    for key in path:
        if not isinstance(d, dict):
            return None
        d = d.get(key)
    return d


def resolve(variety_json, form_json, gender):
    """Return (url, tier) for one entry. Tier is 'artwork', 'home' or 'pixel'."""
    sprites = variety_json.get("sprites", {})

    if gender == "F":
        for url, tier in (
            (_dig(sprites, "other", "home", "front_female"), "home"),
            (_dig(sprites, "front_female"), "pixel"),
        ):
            if url:
                return url, tier
        # Fall through: many gender-different species have no female render,
        # so the male asset stands in rather than showing nothing.

    if form_json is not None:
        url = _dig(form_json, "sprites", "front_default")
        if url:
            return url, "pixel"

    for url, tier in (
        (_dig(sprites, "other", "official-artwork", "front_default"), "artwork"),
        (_dig(sprites, "other", "home", "front_default"), "home"),
        (_dig(sprites, "front_default"), "pixel"),
    ):
        if url:
            return url, tier

    return None, None
