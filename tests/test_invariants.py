"""Invariants that must hold for every game, not just the validated one.

The Z-A tests pin numbers verified against real boxes. These check structural
properties that no amount of rule drift should ever break - and they cover the
cases where the sprite fallback chain does real work (Alcremie's 63 creams, the
pixel-tier entries in Scarlet/Violet) which the Z-A suite never touches.
"""

import pytest

from livingdex.layout import GAMES, build_layout


@pytest.fixture(scope="module", params=sorted(GAMES))
def layout(request):
    return build_layout(request.param)


def test_positions_are_contiguous_within_each_section(layout):
    """Contiguous inside a section, but NOT across sections: each dex is padded
    up to a whole box so the next one opens on a clean box boundary."""
    for s in layout["sections"]:
        ps = [e["position"] for e in layout["entries"] if e["dex"] == s["dex"]]
        assert ps == list(range(s["start_position"], s["end_position"] + 1))


def test_sections_are_padded_to_whole_boxes(layout):
    """The gap between one section's end and the next section's start is only
    ever the padding needed to reach a box boundary."""
    for prev, nxt in zip(layout["sections"], layout["sections"][1:]):
        padded = ((prev["end_position"] + 29) // 30) * 30
        assert nxt["start_position"] == padded + 1


def test_box_and_slot_agree_with_position(layout):
    for e in layout["entries"]:
        assert e["box"] == (e["position"] - 1) // 30 + 1
        assert e["slot"] == (e["position"] - 1) % 30 + 1


def test_each_section_starts_on_a_clean_box(layout):
    for s in layout["sections"]:
        assert s["start_slot"] == 1, f"{s['dex']} does not start a box"


def test_dex_numbers_never_go_backwards_within_a_section(layout):
    for s in layout["sections"]:
        nums = [e["dex_no"] for e in layout["entries"] if e["dex"] == s["dex"]]
        assert nums == sorted(nums), f"{s['dex']} is out of dex order"


def test_each_dex_number_occupies_consecutive_positions(layout):
    """A species' forms must sit together - a split block means the expansion
    ran out of order somewhere."""
    for s in layout["sections"]:
        by_num = {}
        for e in layout["entries"]:
            if e["dex"] == s["dex"]:
                by_num.setdefault(e["dex_no"], []).append(e["position"])
        for num, ps in by_num.items():
            assert ps == list(range(ps[0], ps[0] + len(ps))), \
                f"{s['dex']} #{num} is split across non-consecutive positions"


def test_every_entry_has_a_sprite(layout):
    missing = [e["display_name"] for e in layout["entries"] if not e["sprite_url"]]
    assert not missing


def test_every_entry_has_a_display_name(layout):
    assert all(e["display_name"] for e in layout["entries"])


def test_sprite_tier_is_always_known(layout):
    assert all(e["sprite_tier"] in ("artwork", "home", "pixel")
               for e in layout["entries"])


def test_no_duplicate_entries_within_a_section(layout):
    """The same form may legitimately appear in several dexes, but never twice
    in one."""
    for s in layout["sections"]:
        keys = [(e["form"], e["gender"]) for e in layout["entries"]
                if e["dex"] == s["dex"]]
        assert len(keys) == len(set(keys)), f"{s['dex']} has duplicate forms"


def test_dlc_repeats_are_preserved_across_sections():
    """A species in several dexes gets a position in each - the whole point of
    a full living dex, even though the game registers it once."""
    sv = build_layout("scarlet-violet")
    oricorio = [e for e in sv["entries"] if e["species"] == "oricorio"]
    assert len({e["dex"] for e in oricorio}) == 3
    assert len(oricorio) == 12  # 4 styles in each of 3 dexes
