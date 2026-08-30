"""Settings change which candidates become slots, and therefore every position.

The defaults must reproduce the previously verified layouts exactly - if a
refactor moves them, the Legends Z-A validation no longer means anything.
"""

import pytest

from livingdex import build_catalog, compute_layout
from livingdex.settings import merge


@pytest.fixture(scope="module")
def catalogs():
    return {g: build_catalog(g) for g in
            ("legends-za", "scarlet-violet", "sword-shield", "legends-arceus")}


def total(catalogs, game, **overrides):
    return compute_layout(catalogs[game], overrides)["total_entries"]


def section(layout, dex):
    return next(s for s in layout["sections"] if s["dex"] == dex)


# --- the defaults must not drift -------------------------------------------

@pytest.mark.parametrize("game,expected", [
    ("legends-za", 461), ("scarlet-violet", 1178),
    ("sword-shield", 1052), ("legends-arceus", 369),
])
def test_default_totals_are_unchanged(catalogs, game, expected):
    assert total(catalogs, game) == expected


def test_catalog_holds_more_than_the_defaults_use(catalogs):
    """Nothing absent from the catalogue could ever be switched on."""
    for game, catalog in catalogs.items():
        assert catalog["candidates"] > total(catalogs, game), game


# --- the appendix reproduces the real Z-A dex ------------------------------

def test_appendix_reproduces_the_built_lumiose_dex(catalogs):
    """His Lumiose boxes hold 299, not 298: Eternal Flower Floette is parked
    after Mewtwo at the end of box 10 rather than beside the other Floette."""
    layout = compute_layout(catalogs["legends-za"], {"appendix": True})
    lumiose = section(layout, "lumiose-city")
    assert lumiose["entries"] == 299
    assert (lumiose["end_box"], lumiose["end_slot"]) == (10, 29)


def test_appendix_entry_sits_after_the_last_numbered_one(catalogs):
    layout = compute_layout(catalogs["legends-za"], {"appendix": True})
    lumiose = [e for e in layout["entries"] if e["dex"] == "lumiose-city"]
    assert lumiose[-1]["form"] == "floette-eternal"
    assert lumiose[-2]["species"] == "mewtwo"


def test_appendix_is_off_by_default(catalogs):
    layout = compute_layout(catalogs["legends-za"])
    assert not [e for e in layout["entries"] if e["appendix"]]


# --- individual toggles -----------------------------------------------------

def test_alcremie_reduces_to_nine_creams(catalogs):
    """63 = 9 creams x 7 sweets; 'reduced' fixes the sweet."""
    layout = compute_layout(catalogs["sword-shield"], {"reduce": {"alcremie": "reduced"}})
    assert len([e for e in layout["entries"] if e["species"] == "alcremie"]) == 9
    layout = compute_layout(catalogs["sword-shield"], {"reduce": {"alcremie": "one"}})
    assert len([e for e in layout["entries"] if e["species"] == "alcremie"]) == 1


def test_unown_and_vivillon_are_all_or_one(catalogs):
    la = compute_layout(catalogs["legends-arceus"], {"reduce": {"unown": "one"}})
    assert len([e for e in la["entries"] if e["species"] == "unown"]) == 1
    sv = compute_layout(catalogs["scarlet-violet"], {"reduce": {"vivillon": "one"}})
    assert len([e for e in sv["entries"] if e["species"] == "vivillon"]) == 1


def test_furfrou_and_minior_are_not_reducible(catalogs):
    """Small enough to just collect - deliberately not a toggle."""
    layout = compute_layout(catalogs["legends-za"], {"reduce": {"alcremie": "one"}})
    assert len([e for e in layout["entries"] if e["species"] == "furfrou"]) == 10


def test_legendary_forms_opt_in(catalogs):
    """Ogerpon's four masks, Urshifu's two styles, Calyrex's riders."""
    default = compute_layout(catalogs["scarlet-violet"])
    opened = compute_layout(catalogs["scarlet-violet"], {"legendary_forms": "all"})
    assert len([e for e in default["entries"] if e["species"] == "ogerpon"]) == 1
    assert len([e for e in opened["entries"] if e["species"] == "ogerpon"]) == 4
    ss = compute_layout(catalogs["sword-shield"], {"legendary_forms": "all"})
    assert len([e for e in ss["entries"] if e["species"] == "urshifu"]) == 2


def test_dlc_repeats_can_be_collapsed(catalogs):
    """The largest single lever: a slot per species per game, not per dex."""
    assert total(catalogs, "scarlet-violet", dlc_repeats=False) == 913
    assert total(catalogs, "sword-shield", dlc_repeats=False) == 768


def test_gender_differences_can_be_collapsed(catalogs):
    layout = compute_layout(catalogs["legends-za"], {"gender_differences": False})
    assert not [e for e in layout["entries"] if e["gender"] == "F"]
    pikachu = [e for e in layout["entries"] if e["species"] == "pikachu"]
    assert len(pikachu) == 1


# --- positions stay coherent under every setting ---------------------------

@pytest.mark.parametrize("overrides", [
    {}, {"appendix": True}, {"legendary_forms": "all"},
    {"gender_differences": False}, {"dlc_repeats": False},
    {"reduce": {"alcremie": "one", "unown": "one", "vivillon": "one"}},
    {"offset_boxes": 3},
])
def test_sections_still_start_on_clean_boxes(catalogs, overrides):
    for game in catalogs:
        layout = compute_layout(catalogs[game], overrides)
        for sec in layout["sections"]:
            assert sec["start_slot"] == 1, (game, sec["dex"], overrides)
        positions = [e["position"] for e in layout["entries"]]
        assert positions == sorted(positions)
        assert len(set(positions)) == len(positions)


# --- validation -------------------------------------------------------------

@pytest.mark.parametrize("bad", [
    {"legendary_forms": "some"}, {"reduce": {"alcremie": "most"}},
    {"offset_boxes": -1}, {"nonsense": True},
])
def test_bad_settings_are_rejected(bad):
    with pytest.raises(ValueError):
        merge(bad)
