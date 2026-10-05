"""Committed catalogues and committed sprite files agree, and the overrides do
the job they exist for."""

import pytest
from conftest import entries

from livingdex.catalog import GAMES
from livingdex.paths import SPRITE_DIR
from livingdex.sprites import OVERRIDES, SHINY_OVERRIDES, archived, local_path


def referenced(catalogs):
    pictures = {
        look["picture"]
        for c in catalogs.values()
        for e in entries(c)
        for look in e.get("sexes", []) + e.get("forms", [])
        if "picture" in look
    }
    return pictures | {
        e[k] for c in catalogs.values() for e in entries(c) for k in ("sprite", "shiny")
    }


def test_every_sprite_is_local_and_on_disk(catalogs):
    missing = sorted(
        p
        for p in referenced(catalogs)
        if not p.startswith("/sprites/") or not (SPRITE_DIR / p[9:]).exists()
    )
    assert not missing, missing[:5]


def test_no_sprite_file_is_orphaned(catalogs):
    names = {p.removeprefix("/sprites/") for p in referenced(catalogs)}
    on_disk = {p.relative_to(SPRITE_DIR).as_posix() for p in SPRITE_DIR.rglob("*.webp")}
    orphans = sorted(on_disk - names)
    assert not orphans, orphans[:5]


def test_every_entry_has_its_own_shiny_copy_unless_it_is_never_shiny(catalogs):
    for c in catalogs.values():
        for e in entries(c):
            if e.get("never_shiny"):
                assert e["shiny"] == e["sprite"]
            else:
                assert e["shiny"] == "/sprites/shiny/" + e["sprite"].removeprefix("/sprites/")


def test_every_override_has_a_shiny_stand_in():
    assert set(SHINY_OVERRIDES) == set(OVERRIDES.values())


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


@pytest.mark.parametrize("species", ["meganium", "pikachu", "sneasel-hisui"])
def test_a_pair_without_female_artwork_is_drawn_alike(catalogs, species):
    """Both take a HOME render, since no female has official artwork."""
    assert sprite_of(catalogs, species, "M").startswith("/sprites/other-home-")
    assert sprite_of(catalogs, species, "F").startswith("/sprites/other-home-female-")


def test_unfezant_male_keeps_his_artwork(catalogs):
    """His female has artwork of her own, so the pair is already alike."""
    assert sprite_of(catalogs, "unfezant", "M").startswith("/sprites/other-official-artwork-")


def test_unown_f_is_not_drawn_as_unown_a(catalogs):
    """Upstream's Unown F artwork is a copy of Unown A's."""
    assert sprite_of(catalogs, "unown-f") != sprite_of(catalogs, "unown-a")


def test_an_archived_file_keeps_its_name_and_crop():
    url = archived("HOME0854A_b.png", [1, 2, 3, 4])
    assert url.endswith("/c/c9/HOME0854A_b.png#crop=1,2,3,4")
    assert local_path(url) == "/sprites/bulbapedia-HOME0854A_b.webp"
