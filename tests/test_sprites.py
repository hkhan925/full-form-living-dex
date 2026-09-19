"""The committed catalogues and the committed sprite files must agree.

Rebuilding a catalogue writes upstream URLs back into it, so forgetting to re-run
scripts/fetch_sprites.py would leave the app pointing at files that are not
there. That fails silently in a browser - a grid of broken images - so it is
checked here instead.
"""

import glob
import json
import os

import pytest

from livingdex import overrides

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPRITE_DIR = os.path.join(ROOT, "web", "public", "sprites")
CATALOGS = sorted(glob.glob(os.path.join(ROOT, "data", "catalog", "*.json")))


@pytest.fixture(scope="module", params=CATALOGS, ids=lambda p: os.path.basename(p))
def catalog(request):
    with open(request.param, encoding="utf-8") as f:
        return json.load(f)


def test_every_sprite_is_local(catalog):
    """No entry may point at a remote host - that is the whole point."""
    remote = {e["sprite_url"] for e in catalog["entries"]
              if not e["sprite_url"].startswith("/sprites/")}
    assert not remote, f"{len(remote)} entries still hotlink: {sorted(remote)[:3]}"


def test_every_referenced_sprite_file_exists(catalog):
    missing = sorted({
        e["sprite_url"] for e in catalog["entries"]
        if not os.path.exists(
            os.path.join(SPRITE_DIR, os.path.basename(e["sprite_url"])))
    })
    assert not missing, f"{len(missing)} missing files, e.g. {missing[:3]}"


def test_upstream_source_is_recorded(catalog):
    """Kept so the fetch stays re-runnable and each file's origin is auditable."""
    assert all(e.get("sprite_source", "").startswith("https://")
               for e in catalog["entries"])


def test_no_orphaned_sprite_files():
    """Every committed file is referenced by some layout."""
    referenced = set()
    for path in CATALOGS:
        with open(path, encoding="utf-8") as f:
            for e in json.load(f)["entries"]:
                referenced.add(os.path.basename(e["sprite_url"]))
    on_disk = {n for n in os.listdir(SPRITE_DIR) if n.endswith(".webp")}
    assert not (on_disk - referenced), f"orphans: {sorted(on_disk - referenced)[:5]}"


def test_no_override_is_dead():
    """An override matching nothing is a typo that would never show on screen."""
    used = set()
    for path in CATALOGS:
        with open(path, encoding="utf-8") as f:
            for e in json.load(f)["entries"]:
                used.add((e["species"], e["form"], e["gender"]))
    unused = sorted(k for k in overrides.OVERRIDES if k not in used)
    assert not unused, f"overrides matching no entry: {unused}"


# Pairs that are two different Pokemon to a collector but were one picture on
# screen, which is the whole of what the overrides are here to stop.
LOOKALIKES = [
    ("pyroar-male", "pyroar-female"),
    ("frillish-male", "frillish-female"),
    ("jellicent-male", "jellicent-female"),
]

# And the pairs that share one on purpose. The antique tea forms differ only on
# the underside, so every picture of them from the front is the same picture;
# the form label carries it instead. Pinned so that a well-meaning refetch of
# `854-antique.png` - which is pixel-identical to `854.png` - does not get read
# as having fixed something.
INTENTIONAL_TWINS = [
    ("sinistea-phony", "sinistea-antique"),
    ("polteageist-phony", "polteageist-antique"),
    ("poltchageist-counterfeit", "poltchageist-artisan"),
    ("sinistcha-unremarkable", "sinistcha-masterpiece"),
]


def _pair(catalog, left, right):
    by_form = {e["form"]: e["sprite_url"] for e in catalog["entries"]}
    if left not in by_form or right not in by_form:
        pytest.skip(f"{left}/{right} not in this game")
    return by_form[left], by_form[right]


@pytest.mark.parametrize("left,right", LOOKALIKES, ids=lambda f: f)
def test_lookalike_forms_do_not_share_a_sprite(catalog, left, right):
    a, b = _pair(catalog, left, right)
    assert a != b


@pytest.mark.parametrize("left,right", INTENTIONAL_TWINS, ids=lambda f: f)
def test_antique_tea_forms_share_their_base_picture(catalog, left, right):
    a, b = _pair(catalog, left, right)
    assert a == b


def test_unfezant_female_is_not_the_male_picture(catalog):
    """The one gender-flag species with artwork of its own. The other 92 have
    none anywhere, so they still share the male picture - not a bug here."""
    pics = {e["gender"]: e["sprite_url"] for e in catalog["entries"]
            if e["species"] == "unfezant"}
    if len(pics) < 2:
        pytest.skip("Unfezant not in this game")
    assert pics["M"] != pics["F"]
