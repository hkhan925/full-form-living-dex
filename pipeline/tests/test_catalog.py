"""The committed catalogues: reproducible from the pipeline, and shaped by the
form rules. Layout and settings are tested in web/src/layout.test.ts."""

import json

import pytest
from conftest import entries

from livingdex import rules
from livingdex.catalog import GAMES, dumps
from livingdex.cli import build_all
from livingdex.paths import CATALOG_DIR, FORM_DIFFERENCES, GENDER_DIFFERENCES


@pytest.fixture(scope="module")
def fresh():
    return build_all()


@pytest.mark.parametrize("game", GAMES)
def test_committed_catalogue_is_what_the_pipeline_builds(fresh, game):
    """Fails when rules.json or the code changed without `livingdex build`."""
    assert (CATALOG_DIR / f"{game}.json").read_text("utf-8") == dumps(fresh[0][game])


@pytest.mark.parametrize("game", GAMES)
def test_committed_evolutions_are_what_the_pipeline_builds(fresh, evolutions, game):
    assert evolutions[game] == json.loads(json.dumps(fresh[1][game]))


@pytest.mark.parametrize("game", GAMES)
def test_dex_numbers_are_in_order_and_each_is_one_run(catalogs, game):
    for section in catalogs[game]["sections"]:
        numbered = [
            e["dex_no"]
            for e in section["entries"]
            if not any(e.get(tag) for tag in ("appendix", "undexed", "undexed_legendary"))
        ]
        assert numbered == sorted(numbered), section["dex"]


@pytest.mark.parametrize("game", GAMES)
def test_every_id_names_one_entry(catalogs, game):
    """Ids key saved state, so two slots shown together never share one. A
    national section replaces the others, and shares their ids."""
    shown = [
        [
            e["id"]
            for s in catalogs[game]["sections"]
            if bool(s.get("national")) == national
            for e in s["entries"]
        ]
        for national in (False, True)
    ]
    for ids in shown:
        assert len(ids) == len(set(ids))
    if shown[1]:
        assert set(shown[0]) <= set(shown[1])


def test_ids_say_what_an_entry_is(catalogs):
    ids = [e["id"] for e in entries(catalogs["sword-shield"])]
    assert "meowstic-male" in ids
    assert {"magikarp:m", "magikarp:f", "magikarp:m@isle-of-armor"} <= set(ids)


@pytest.mark.parametrize("game", GAMES)
def test_no_form_appears_twice_in_one_dex(catalogs, game):
    for section in catalogs[game]["sections"]:
        keys = [(e["form"], e["gender"]) for e in section["entries"]]
        assert len(keys) == len(set(keys)), section["dex"]


def za(catalogs, species, dex="lumiose-city"):
    return [e for e in entries(catalogs["legends-za"], dex) if e["species"] == species]


def test_spiky_eared_pichu_is_excluded_at_the_form_level(catalogs):
    assert [e["form"] for e in za(catalogs, "pichu")] == ["pichu"]


def test_gender_is_per_variety(catalogs):
    """Raichu has a female sprite; Alolan Raichu does not."""
    assert [(e["form"], e["gender"]) for e in za(catalogs, "raichu")] == [
        ("raichu", "M"),
        ("raichu", "F"),
        ("raichu-alola", None),
    ]


def test_genders_that_are_varieties_are_not_doubled(catalogs):
    assert len(za(catalogs, "meowstic")) == 2


def test_battle_only_forms_and_megas_are_excluded(catalogs):
    forms = [e["form"] for e in entries(catalogs["legends-za"])]
    assert not [f for f in forms if f.endswith("-mega") or "-mega-" in f]


def test_roaming_gimmighoul_is_excluded(catalogs):
    assert [
        e["form"] for e in entries(catalogs["scarlet-violet"]) if e["species"] == "gimmighoul"
    ] == ["gimmighoul-chest"]


def test_vivillon_is_restricted_per_game(catalogs):
    assert len(za(catalogs, "vivillon")) == 3
    assert (
        len(
            [e for e in entries(catalogs["scarlet-violet"], "paldea") if e["species"] == "vivillon"]
        )
        == 20
    )


def test_legendary_forms_are_tagged_not_dropped(catalogs):
    """One slot by default, but every form stays switchable."""
    ogerpon = [e for e in entries(catalogs["scarlet-violet"]) if e["species"] == "ogerpon"]
    assert [bool(e.get("legendary_alt")) for e in ogerpon] == [False, True, True, True]


def test_regional_legendaries_are_not_alternate_forms(catalogs):
    birds = [
        e
        for e in entries(catalogs["sword-shield"], "crown-tundra")
        if e["species"] in ("articuno", "zapdos", "moltres")
    ]
    assert len(birds) == 6 and not [e for e in birds if e.get("legendary_alt")]


def test_eternal_floette_is_an_appendix_of_lumiose_only(catalogs):
    lumiose = entries(catalogs["legends-za"], "lumiose-city")
    assert lumiose[-1]["form"] == "floette-eternal" and lumiose[-1]["appendix"]
    others = [e for g in GAMES if g not in ("legends-za", "home") for e in entries(catalogs[g])]
    assert not [e for e in others if e["form"] == "floette-eternal"]


def test_home_holds_every_species_in_one_dex(catalogs):
    """HOME's one dex is the National dex, so no setting swaps it out."""
    (section,) = catalogs["home"]["sections"]
    assert "national" not in section and not [e for e in section["entries"] if e.get("repeat")]
    assert len({e["species"] for e in section["entries"]}) == 1025


def test_home_keeps_what_its_boxes_hold(catalogs):
    """Caps (tagged as gifts) and Eternal Flower sit beside their species; HOME stores Arceus and
    Silvally as Normal and refuses fused legendaries and Eternamax."""
    home = entries(catalogs["home"])
    forms = [e["form"] for e in home]
    pikachu = [f for f in forms if f.startswith("pikachu")]
    caps = [e for e in home if e["form"].endswith("-cap")]
    assert len(caps) == 8 and all(e.get("gift") for e in caps)
    assert len(pikachu) == 10 and not [f for f in pikachu if f.endswith(("-starter", "-cosplay"))]
    floette = [e for e in home if e["species"] == "floette"]
    assert floette[-1]["form"] == "floette-eternal" and "appendix" not in floette[-1]
    assert [f for f in forms if f.startswith(("arceus", "silvally"))] == [
        "arceus-normal",
        "silvally-normal",
    ]
    assert not {"kyurem-black", "necrozma-dusk", "calyrex-ice", "eternatus-eternamax"} & set(forms)
    assert "pichu-spiky-eared" not in forms and "gimmighoul-roaming" not in forms


def test_species_in_several_dexes_repeat_in_each(catalogs):
    oricorio = [e for e in entries(catalogs["scarlet-violet"]) if e["species"] == "oricorio"]
    assert len(oricorio) == 12  # 4 styles in each of 3 dexes
    assert [bool(e.get("repeat")) for e in oricorio] == [False] * 4 + [True] * 8


def test_reducible_sets_are_ranked(catalogs):
    alcremie = [e for e in entries(catalogs["sword-shield"], "galar") if e["species"] == "alcremie"]
    ranks = [e["reduce_rank"] for e in alcremie]
    assert (len(alcremie), ranks.count(0), ranks.count(1)) == (63, 1, 8)
    assert catalogs["sword-shield"]["reducible"] == {"alcremie": ["one", "reduced", "all"]}


def forms_in(catalogs, game):
    return {e["form"] for s in catalogs[game]["sections"] for e in s["entries"]}


def test_a_form_is_kept_only_where_the_save_can_hold_it(catalogs):
    """Legends Arceus holds only the Hisuian Growlithe; Sword/Shield predates it;
    Scarlet/Violet takes it by HOME transfer and breeding."""
    la, swsh, sv = (
        forms_in(catalogs, g) for g in ("legends-arceus", "sword-shield", "scarlet-violet")
    )
    assert "raichu-alola" not in la and "vulpix-alola" in la
    assert ("growlithe" in la, "growlithe-hisui" in la) == (False, True)
    assert ("growlithe" in swsh, "growlithe-hisui" in swsh) == (True, False)
    assert {"growlithe", "growlithe-hisui", "sneasel-hisui"} <= sv


def test_forms_needing_outside_help_are_tagged_not_dropped(catalogs):
    """Hisuian Growlithe is a gift in Kitakami; Hisuian Sneasel needs one moved in."""
    sv = {e["form"]: e.get("outside", False) for e in entries(catalogs["scarlet-violet"])}
    assert sv["growlithe-hisui"] is False
    assert sv["sneasel-hisui"] is True


def test_vivillons_one_slot_is_the_pattern_the_game_has(catalogs):
    kept = [
        e["form"]
        for e in entries(catalogs["scarlet-violet"], "paldea")
        if e["species"] == "vivillon" and e["reduce_rank"] == 0
    ]
    assert kept == ["vivillon-fancy"]


def test_unnumbered_evolutions_follow_their_family(catalogs):
    paldea = [e["species"] for e in entries(catalogs["scarlet-violet"], "paldea")]
    assert paldea[paldea.index("sneasler") - 1] == "weavile"
    assert paldea[paldea.index("perrserker") - 1] == "persian"
    sneasler = [e for e in entries(catalogs["scarlet-violet"]) if e["species"] == "sneasler"]
    assert all(e["undexed"] and e["dex_no"] is None for e in sneasler)


def test_unnumbered_legendaries_close_the_last_dex(catalogs):
    """Present in Scarlet / Violet's personal table with no dex number and no family in a dex."""
    sections = catalogs["scarlet-violet"]["sections"]
    assert not any(e.get("undexed_legendary") for s in sections[:-1] for e in s["entries"])
    last = sections[-1]["entries"]
    late = [e for e in last if e.get("undexed_legendary")]
    assert last[-len(late) :] == late
    assert all(e["dex_no"] is None for e in late)
    forms = {e["form"]: e for e in late}
    # Held only in their base form: no Eternamax, no ??? Arceus.
    assert "eternatus-eternamax" not in forms and "arceus-unknown" not in forms
    # Only those the game gives itself: Snacksworth's, Kubfu and Meloetta.
    assert "kubfu" in forms and "meloetta-aria" in forms and "articuno" in forms
    assert "mew" not in forms and "regidrago" not in forms and "articuno-galar" not in forms
    assert not any(e.get("outside") for e in late)


def _how(catalog):
    return {e["form"]: e.get("how") for e in entries(catalog)}


def test_how_to_get_follows_the_encounter_tables(catalogs):
    """Checked by hand against PKHeX's tables: a gift, a wild catch, an in-game trade."""
    sv, swsh = _how(catalogs["scarlet-violet"]), _how(catalogs["sword-shield"])
    assert sv["growlithe-hisui"] == ["gift"]
    assert sv["qwilfish-hisui"][0] == "wild"
    assert "trade" in swsh["ponyta"]
    lets_go = _how(catalogs["lets-go"])
    assert lets_go["raichu-alola"] == lets_go["exeggutor-alola"] == ["trade"]
    assert _how(catalogs["firered-leafgreen"])["bulbasaur"] == ["gift"]


def test_forms_the_game_cannot_give_have_no_method(catalogs):
    """The app says Another game for these; HOME gives nothing itself."""
    for game in ("scarlet-violet", "sword-shield"):
        assert all("how" not in e for e in entries(catalogs[game]) if e.get("outside"))
    assert all("how" not in e for e in entries(catalogs["home"]))


def test_how_falls_back_to_evolving_breeding_and_form_changes(catalogs):
    za, bdsp = _how(catalogs["legends-za"]), _how(catalogs["brilliant-diamond-shining-pearl"])
    # The Marine pattern comes only from the gift Spewpa.
    assert za["vivillon-marine"] == ["evolve"]
    assert za["furfrou-heart"] == ["change"]
    assert _how(catalogs["firered-leafgreen"])["pichu"] == ["breed"]
    assert bdsp["rotom-wash"] == ["change"]
    # Mythicals that need another game's save data are left unsaid.
    assert bdsp["darkrai"] is None


def never_shiny(catalogs, game):
    return {e["form"] for e in entries(catalogs[game]) if e.get("never_shiny")}


def test_never_shiny_forms_follow_what_the_save_can_hold(catalogs):
    # Pecharunt has only ever been given shiny-locked; Koraidon had a shiny gift.
    sv = never_shiny(catalogs, "scarlet-violet")
    assert {"pecharunt", "ogerpon", "ursaluna-bloodmoon"} <= sv
    assert not {"koraidon-apex-build", "ursaluna", "chi-yu"} & sv
    # Pikachu's caps were only ever gifts, none of them shiny.
    assert "pikachu-original-cap" in never_shiny(catalogs, "home")
    assert "floette-eternal" in never_shiny(catalogs, "legends-za")
    # Brilliant Diamond / Shining Pearl's mythicals can be shiny in the game itself.
    assert not never_shiny(catalogs, "brilliant-diamond-shining-pearl")
    # An older save holds less: Arceus was never shiny before Generation VI.
    assert "arceus-fire" in never_shiny(catalogs, "platinum")
    assert "arceus-fire" not in never_shiny(catalogs, "legends-arceus")


def test_never_shiny_names_only_forms_a_catalogue_holds(catalogs):
    from livingdex.paths import NEVER_SHINY

    facts = json.loads(NEVER_SHINY.read_text("utf-8"))
    for game in GAMES:
        assert set(facts[game]) <= {e["form"] for e in entries(catalogs[game])}, game


def test_each_sex_of_a_pair_knows_both_looks(catalogs):
    """Male first, each with what sets it apart, and both in the same section."""
    for catalog in catalogs.values():
        for section in catalog["sections"]:
            by_id = {e["id"]: e for e in section["entries"]}
            for e in section["entries"]:
                if rules.sex_of(e["form"], e["gender"]) is None:
                    assert "sexes" not in e, e["id"]
                    continue
                sexes = e["sexes"]
                assert e["id"] in {s["id"] for s in sexes}
                looks = [by_id[s["id"]] for s in sexes]
                assert [rules.sex_of(x["form"], x["gender"])[0] for x in looks] == ["M", "F"]
                assert all(s["note"] for s in sexes), e["id"]


def test_every_gender_difference_is_used(catalogs):
    used = {
        rules.sex_of(e["form"], e["gender"])[1]
        for c in catalogs.values()
        for e in entries(c)
        if rules.sex_of(e["form"], e["gender"])
    }
    written = json.loads(GENDER_DIFFERENCES.read_text("utf-8"))
    assert used == set(written) - {"_comment"}


def test_lookalike_forms_each_list_the_others(catalogs):
    """In form_differences.json's order, all in the entry's own section."""
    written = rules.form_differences()
    for catalog in catalogs.values():
        for section in catalog["sections"]:
            by_id = {e["id"]: e for e in section["entries"]}
            for e in section["entries"]:
                if "forms" not in e:
                    continue
                listed = [by_id[f["id"]]["form"] for f in e["forms"]]
                assert e["form"] in listed
                assert listed == [form for form in written[e["species"]] if form in listed]


def test_every_form_difference_is_used(catalogs):
    used = {e["species"] for c in catalogs.values() for e in entries(c) if "forms" in e}
    written = json.loads(FORM_DIFFERENCES.read_text("utf-8"))
    assert used == set(written) - {"_comment"}


def test_a_hidden_difference_is_pictured_from_behind(catalogs):
    """Both sexes of Torchic, and both of Sinistea's forms, carry their back view."""
    oras = entries(catalogs["omega-ruby-alpha-sapphire"])
    torchic = next(e for e in oras if e["id"] == "torchic:m")
    assert [s["picture"] for s in torchic["sexes"]] == [
        "/sprites/bulbapedia-HOME0255_b.webp",
        "/sprites/bulbapedia-HOME0255_f_b.webp",
    ]
    sinistea = next(e for e in entries(catalogs["sword-shield"]) if e["id"] == "sinistea-antique")
    assert all(f["picture"] for f in sinistea["forms"])
