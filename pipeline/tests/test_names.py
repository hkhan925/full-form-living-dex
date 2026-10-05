from conftest import entries

from livingdex.names import display_name, form_label


def test_names_are_spelt_the_way_the_games_spell_them(catalogs):
    names = {e["display_name"] for e in entries(catalogs["legends-za"])}
    assert {
        "Flabébé (Red Flower)",
        "Mr. Mime (Galarian)",
        "Farfetch’d (Kanto)",
        "Porygon-Z",
        "Furfrou (Kabuki Trim)",
        "Pikachu (♀)",
    } <= names


def test_nidoran_is_not_given_a_second_gender_symbol():
    assert display_name("nidoran-f", "nidoran-f", "F") == "Nidoran♀"
    assert display_name("pikachu", "pikachu", "F") == "Pikachu (♀)"


def test_a_form_is_labelled_by_what_makes_it_different():
    assert form_label("farfetchd", "farfetchd-galar") == "Galarian"
    assert form_label("aegislash", "aegislash-shield") == "Shield"
    assert form_label("calyrex", "calyrex-ice") == "Ice Rider"
    assert form_label("tauros", "tauros-paldea-aqua-breed") == "Paldean, Aqua Breed"
    # No English name upstream, so the slug stands in.
    assert form_label("mothim", "mothim-sandy") == "Sandy"


def test_an_original_form_is_named_for_its_region_beside_a_regional_one(catalogs):
    names = {e["display_name"] for e in entries(catalogs["scarlet-violet"])}
    assert {
        "Meowth (Kanto)",
        "Wooper (Johto, ♂)",
        "Tauros (Kanto)",
        "Zorua (Unova)",
        "Sneasel (Hisuian, ♀)",
    } <= names
    # No regional sibling, so nothing to tell apart.
    assert "Pikachu (♂)" in names
    # Legends Arceus has only Hisuian Growlithe.
    arceus = {e["display_name"] for e in entries(catalogs["legends-arceus"])}
    assert not any(n.startswith("Growlithe (Kanto") for n in arceus)


def test_a_regional_evolution_is_named_for_its_region_away_from_home(catalogs):
    names = {e["display_name"] for e in entries(catalogs["scarlet-violet"])}
    assert {
        "Perrserker (Galarian)",
        "Sneasler (Hisuian)",
        "Wyrdeer (Hisuian)",
        "Ursaluna (Hisuian)",
        "Ursaluna (Bloodmoon)",
        "Basculegion (Hisuian, Female)",
        "Clodsire",
    } <= names
    # At home it is just itself.
    arceus = {e["display_name"] for e in entries(catalogs["legends-arceus"])}
    assert {"Sneasler", "Ursaluna"} <= arceus
    sword = {e["display_name"] for e in entries(catalogs["sword-shield"])}
    assert "Perrserker" in sword
