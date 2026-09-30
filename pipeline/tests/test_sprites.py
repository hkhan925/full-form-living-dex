"""Committed catalogues and committed sprite files agree, and the overrides do
the job they exist for."""

import pytest
from conftest import entries

from livingdex.catalog import GAMES
from livingdex.paths import SPRITE_DIR
from livingdex.sprites import OVERRIDES


def referenced(catalogs):
    return {e["sprite"] for c in catalogs.values() for e in entries(c)}


def test_every_sprite_is_local_and_on_disk(catalogs):
    missing = sorted(
        p
        for p in referenced(catalogs)
        if not p.startswith("/sprites/") or not (SPRITE_DIR / p[9:]).exists()
    )
    assert not missing, missing[:5]


def test_no_sprite_file_is_orphaned(catalogs):
    names = {p.removeprefix("/sprites/") for p in referenced(catalogs)}
    orphans = sorted(p.name for p in SPRITE_DIR.glob("*.webp") if p.name not in names)
    assert not orphans, orphans[:5]


def test_every_override_matches_an_entry(catalogs):
    used = {(e["species"], e["form"], e["gender"]) for c in catalogs.values() for e in entries(c)}
    assert set(OVERRIDES) <= used, set(OVERRIDES) - used


def sprite_of(catalogs, form, gender=None):
    for g in GAMES:
        for e in entries(catalogs[g]):
            if e["form"] == form and e["gender"] == gender:
                return e["sprite"]
    raise LookupError(form)


@pytest.mark.parametrize(
    "male,female",
    [
        ("pyroar-male", "pyroar-female"),
        ("frillish-male", "frillish-female"),
        ("jellicent-male", "jellicent-female"),
    ],
)
def test_sexes_spelled_as_forms_get_their_own_picture(catalogs, male, female):
    assert sprite_of(catalogs, male) != sprite_of(catalogs, female)


def test_unfezant_female_gets_her_own_picture(catalogs):
    assert sprite_of(catalogs, "unfezant", "M") != sprite_of(catalogs, "unfezant", "F")


@pytest.mark.parametrize(
    "base,antique",
    [
        ("sinistea-phony", "sinistea-antique"),
        ("poltchageist-counterfeit", "poltchageist-artisan"),
    ],
)
def test_antique_tea_forms_share_the_base_picture(catalogs, base, antique):
    """They differ only on the underside; the form label says which."""
    assert sprite_of(catalogs, base) == sprite_of(catalogs, antique)


@pytest.mark.parametrize(
    "form", ["flabebe-yellow", "vivillon-marine", "unown-b", "alcremie-ruby-cream-strawberry-sweet"]
)
def test_cosmetic_forms_get_artwork_not_a_pixel_sprite(catalogs, form):
    assert "official-artwork" in sprite_of(catalogs, form)


def test_therian_enamorus_has_one_slot(catalogs):
    """She is female-only; PokéAPI lists her default sprite as a female one."""
    assert sprite_of(catalogs, "enamorus-therian")
