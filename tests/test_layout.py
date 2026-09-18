"""Regression tests pinned to a physically completed Legends Z-A living dex.

Every assertion here was verified against Pokemon HOME box screenshots, so a
failure means the expansion rules have drifted from reality - not that a number
needs updating.

Totals alone are not enough. During development, an over-counted spiky-eared
Pichu (+1) and an over-counted Zygarde (-3 instead of -4) cancelled out into a
total that matched the real dex exactly while both rules were wrong. The
slot-level landmarks below are what actually caught it.
"""

import pytest

from livingdex.expand import display_name, form_label
from livingdex.layout import build_layout, find, evolution_line


@pytest.fixture(scope="module")
def za():
    return build_layout("legends-za")


def at(layout, position):
    for e in layout["entries"]:
        if e["position"] == position:
            return e
    raise AssertionError(f"no entry at position {position}")


def section(layout, dex):
    return next(s for s in layout["sections"] if s["dex"] == dex)


# --- totals, verified against HOME box counts -------------------------------

def test_lumiose_total(za):
    assert section(za, "lumiose-city")["entries"] == 298


def test_hyperspace_total(za):
    assert section(za, "hyperspace")["entries"] == 163


def test_lumiose_ends_box_10_slot_28(za):
    s = section(za, "lumiose-city")
    assert (s["end_box"], s["end_slot"]) == (10, 28)


def test_dlc_starts_on_clean_box(za):
    """298 pads to 300, so Hyperspace opens Box 11 slot 1."""
    s = section(za, "hyperspace")
    assert (s["start_box"], s["start_slot"]) == (11, 1)


def test_hyperspace_ends_box_16_slot_13(za):
    """Independently reproduces the 'HYPERSPACE 6 - 13' box header."""
    s = section(za, "hyperspace")
    assert (s["end_box"], s["end_slot"]) == (16, 13)


# --- slot-level landmarks ---------------------------------------------------

def test_furfrou_occupies_box_7_slots_20_to_29(za):
    furfrou = [e for e in za["entries"] if e["species"] == "furfrou"]
    assert len(furfrou) == 10
    assert (furfrou[0]["box"], furfrou[0]["slot"]) == (7, 20)
    assert (furfrou[-1]["box"], furfrou[-1]["slot"]) == (7, 29)


def test_galarian_stunfisk_at_199(za):
    assert at(za, 199)["form"] == "stunfisk-galar"


def test_inkay_at_210(za):
    assert at(za, 210)["species"] == "inkay"


def test_female_venusaur_at_box_7_slot_11(za):
    e = at(za, 191)
    assert (e["box"], e["slot"]) == (7, 11)
    assert e["species"] == "venusaur" and e["gender"] == "F"


def test_pichu_then_both_pikachu(za):
    """Spiky-eared Pichu is a form, not a variety - it must not appear."""
    assert at(za, 73)["species"] == "pichu"
    assert (at(za, 74)["species"], at(za, 74)["gender"]) == ("pikachu", "M")
    assert (at(za, 75)["species"], at(za, 75)["gender"]) == ("pikachu", "F")


def test_gender_is_per_variety_not_per_species(za):
    """Raichu has a female sprite; Alolan Raichu does not."""
    raichu = [e for e in za["entries"] if e["species"] == "raichu"]
    assert [e["gender"] for e in raichu] == ["M", "F", None]
    assert raichu[2]["form"] == "raichu-alola"


def test_zubat_line_placeholder_workflow(za):
    """Catch three Zubat, hold three consecutive slots."""
    line = evolution_line("zubat")
    assert line == ["zubat", "golbat", "crobat"]
    counts = [len(find(za, name)) for name in line]
    assert counts == [2, 2, 1]


# --- rule 1: legendaries and mythicals collapse to one slot -----------------

@pytest.mark.parametrize("species", ["zygarde", "genesect", "hoopa",
                                     "magearna", "xerneas", "mewtwo"])
def test_legendary_gets_exactly_one_slot(za, species):
    assert len(find(za, species)) == 1


# --- exclusions -------------------------------------------------------------

def test_eternal_flower_floette_excluded(za):
    """Unique, cannot evolve, kept outside the numbered sequence."""
    assert not [e for e in za["entries"] if e["form"] == "floette-eternal"]


def test_no_megas(za):
    """Z-A adds zygarde-mega and floette-mega; neither is storable.

    Matched on the form suffix, not a substring - 'mega' lives inside
    'meganium', which is an ordinary Pokemon with an ordinary slot.
    """
    megas = [e for e in za["entries"]
             if e["form"].endswith("-mega") or "-mega-" in e["form"]]
    assert not megas


def test_roaming_gimmighoul_excluded(za):
    """Collected as coins, never caught - Chest form only."""
    hits = find(za, "gimmighoul")
    assert len(hits) == 1 and hits[0]["form"] == "gimmighoul-chest"


def test_vivillon_restricted_to_three_patterns(za):
    """Per-game availability, which PokeAPI cannot express: 3 of 20."""
    assert len(find(za, "vivillon")) == 3


# --- box arithmetic ---------------------------------------------------------

def test_offset_shifts_every_section_and_keeps_clean_starts():
    off = build_layout("legends-za", {"offset_boxes": 3})
    assert section(off, "lumiose-city")["start_box"] == 4
    assert section(off, "hyperspace")["start_box"] == 14
    assert section(off, "hyperspace")["start_slot"] == 1


def test_display_names_are_human_readable(za):
    names = {e["display_name"] for e in za["entries"]}
    assert "Furfrou (Kabuki Trim)" in names
    assert "Pikachu (♀)" in names
    assert "Slowbro (Galarian)" in names


def test_names_are_spelt_the_way_the_games_spell_them(za):
    """Not reconstructed from the slug, which cannot hold half of them."""
    names = {e["display_name"] for e in za["entries"]}
    assert "Flabébé (Red Flower)" in names   # accent
    assert "Mr. Mime (Galarian)" in names    # full stop
    assert "Farfetch’d" in names             # apostrophe
    assert "Porygon-Z" in names              # a hyphen that was never a space


def test_nidoran_is_not_given_a_second_gender_symbol():
    """Its name already ends in one, and "Nidoran♀ (♀)" is not a name.

    Nidoran is in none of the four dexes today, so this pins the rule rather
    than the data: a fifth game, or a settings change, could surface it.
    """
    assert display_name("nidoran-f", "nidoran-f", "F") == "Nidoran♀"
    assert display_name("pikachu", "pikachu", "F") == "Pikachu (♀)"


def test_a_form_is_labelled_by_what_makes_it_different():
    """The species is named beside it, so the label does not repeat it.

    PokeAPI writes most of these as "<something> Form", which carries nothing
    here either - and Paldean Tauros, the one written with a bracket of its
    own, must not end up nested inside the label's own brackets.
    """
    assert form_label("farfetchd", "farfetchd-galar") == "Galarian"
    assert form_label("aegislash", "aegislash-shield") == "Shield"
    assert form_label("calyrex", "calyrex-ice") == "Ice Rider"
    assert form_label("tauros", "tauros-paldea-aqua-breed") == "Paldean, Aqua Breed"
    # Five forms have no English name upstream; they fall back to the slug.
    assert form_label("mothim", "mothim-sandy") == "Sandy"


def test_find_matches_a_name_typed_without_its_accents(za):
    """Nobody types é or ’, so neither can be required to get an answer."""
    assert len(find(za, "flabebe")) == 5
    assert len(find(za, "farfetchd")) == 2
    assert len(find(za, "mr mime")) == 2
    assert len(find(za, "furfrou")) == 10


def test_every_entry_carries_its_species_name_on_its_own(za):
    """The inspector heads its panel with the species and nothing else."""
    assert all(e["species_name"] for e in za["entries"])
    flabebe = next(e for e in za["entries"] if e["species"] == "flabebe")
    assert flabebe["species_name"] == "Flabébé"


def test_every_entry_has_a_sprite(za):
    missing = [e["display_name"] for e in za["entries"] if not e["sprite_url"]]
    assert not missing
