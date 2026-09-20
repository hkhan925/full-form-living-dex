"""The committed evolution file must answer the questions the panel asks of it.

Most of these pin a form rule rather than a fact about Pokemon. A chain holds
every form's line at once and the file has to hand back one of them; getting
that wrong does not crash anything, it just quietly shows a Paldean Wooper the
wrong evolution, which is the failure this whole file exists to catch.
"""

import glob
import json
import os

import pytest

from livingdex.evolution import GAME_VERSION_GROUPS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CATALOGS = sorted(glob.glob(os.path.join(ROOT, "data", "catalog", "*.json")))
GAMES = sorted(GAME_VERSION_GROUPS)


@pytest.fixture(scope="module")
def data():
    with open(os.path.join(ROOT, "data", "evolutions.json"), encoding="utf-8") as f:
        return json.load(f)


def line(data, form):
    """The edges of one form's line, as (from name, to name) pairs."""
    entry = data["lines"].get(form)
    if entry is None:
        return []
    edges = data["chains"][entry["chain"]]["edges"]
    return [(edges[i]["from"]["name"], edges[i]["to"]["name"])
            for i in entry["edges"]]


# The case this feature was asked for. Both Woopers are in one chain of three,
# and each of them has to see exactly half of it.
def test_johto_wooper_evolves_into_quagsire_alone(data):
    assert line(data, "wooper") == [("Wooper", "Quagsire")]


def test_paldean_wooper_evolves_into_clodsire_alone(data):
    assert line(data, "wooper-paldea") == [("Wooper (Paldean)", "Clodsire")]


def test_clodsire_looks_back_at_the_paldean_wooper(data):
    """Backwards has to obey the form rule too, or Clodsire claims both."""
    assert line(data, "clodsire") == [("Wooper (Paldean)", "Clodsire")]


def test_gallade_still_shows_the_whole_ralts_line(data):
    """A line is the family, not the path you took to reach it. Gallade is a
    leaf of Kirlia's, and Gardevoir is the sibling it must not hide."""
    names = {n for pair in line(data, "gallade") for n in pair}
    assert {"Ralts", "Kirlia", "Gardevoir", "Gallade"} <= names


def test_eternal_flower_floette_has_no_line(data):
    """It sits in a chain of six and belongs to none of it: no gate names it and
    no result produces it, which is the data saying it cannot evolve."""
    assert "floette-eternal" not in data["lines"]


def test_hisuian_and_kantonian_arcanine_do_not_share_a_line(data):
    assert line(data, "arcanine") == [("Growlithe", "Arcanine")]
    assert line(data, "arcanine-hisui") == [
        ("Growlithe (Hisuian)", "Arcanine (Hisuian)")]


@pytest.mark.parametrize("game", GAMES)
def test_every_edge_answers_every_game(data, game):
    """The fallback must never come up empty. Every edge carries a row marked
    default, so a game with no row of its own still has one to inherit."""
    silent = [(e["from"]["name"], e["to"]["name"])
              for chain in data["chains"] for e in chain["edges"]
              if not e["conditions"][game]]
    assert silent == []


def test_legends_arceus_never_asks_for_a_trade(data):
    """There is no trading in Hisui. Upstream has no Hisui row for any of the 28
    trade evolutions, so without a rule of our own every one of them would tell
    a Legends Arceus player to do the one thing that game has no button for."""
    traded = [(e["from"]["name"], e["to"]["name"], text)
              for chain in data["chains"] for e in chain["edges"]
              for text in e["conditions"]["legends-arceus"]
              if text.startswith("Trade")]
    assert traded == []


def _nodes_and_parents(data, form):
    entry = data["lines"][form]
    edges = data["chains"][entry["chain"]]["edges"]
    nodes, parents = set(), {}
    for i in entry["edges"]:
        src = (edges[i]["from"]["species"], edges[i]["from"]["form"])
        dst = (edges[i]["to"]["species"], edges[i]["to"]["form"])
        nodes |= {src, dst}
        parents.setdefault(dst, []).append(src)
    return nodes, parents


def test_no_line_names_one_pokemon_twice(data):
    """The panel numbers a line 1, 2, 3 and shows each Pokemon once, which only
    works if a line is a tree. Upstream writes Pikachu both ways inside one
    chain - Pichu's step produces it ungated, Raichu's steps gate it to the form
    `pikachu` - so this is the invariant the build has to create, not inherit."""
    twice = []
    for form in data["lines"]:
        _, parents = _nodes_and_parents(data, form)
        twice += [(form, node) for node, ps in parents.items() if len(ps) > 1]
    assert twice == []


def test_every_line_has_exactly_one_first_form(data):
    """Numbering starts somewhere. A second root would start it twice."""
    wrong = []
    for form in data["lines"]:
        nodes, parents = _nodes_and_parents(data, form)
        roots = sorted(n for n in nodes if n not in parents)
        if len(roots) != 1:
            wrong.append((form, roots))
    assert wrong == []


def test_pichu_sees_both_raichu(data):
    """The one the walk used to stop short of. Upstream gates Raichu's two steps
    to the form `pikachu` while Pichu's step produces an ungated one, so a walk
    that arrived from below found no way out and Pichu's panel ended at
    Pikachu - while Pikachu's own panel, starting from the gated spelling,
    showed all four."""
    assert line(data, "pichu") == [
        ("Pichu", "Pikachu"),
        ("Pikachu", "Raichu"),
        ("Pikachu", "Raichu (Alolan)"),
    ]


def test_a_line_reads_the_same_from_every_point_in_it(data):
    """What the panel promises: tapping Talonflame shows what tapping
    Fletchling shows. Every member of a line has to resolve to that same line,
    which is the property a truncated walk breaks and the tree invariants above
    do not - half a line is still a tree.

    Only members the catalogues name are checked, because only those have a
    line of their own to compare. A node with no form of its own - the `Burmy`
    that Mothim evolves from, where the catalogues hold only cloaks - is not a
    catalogue form and goes unexamined here.
    """
    disagree = []
    for form, entry in data["lines"].items():
        edges = data["chains"][entry["chain"]]["edges"]
        for i in entry["edges"]:
            for node in (edges[i]["from"], edges[i]["to"]):
                key = node["form"] or node["species"]
                other = data["lines"].get(key)
                if other is not None and other != entry:
                    disagree.append((form, key))
    assert disagree == []


def test_every_line_points_at_edges_that_exist(data):
    """Indices, not names, so a rebuild that reorders anything shows up here."""
    for form, entry in data["lines"].items():
        assert 0 <= entry["chain"] < len(data["chains"]), form
        edges = data["chains"][entry["chain"]]["edges"]
        assert entry["edges"], f"{form} has an empty line"
        for i in entry["edges"]:
            assert 0 <= i < len(edges), f"{form} points at edge {i}"


@pytest.mark.parametrize("path", CATALOGS, ids=lambda p: os.path.basename(p))
def test_every_catalogue_form_was_considered(path):
    """A form absent from the file must be absent because it has no evolution,
    not because the build skipped it. The file is keyed by form slug, so a
    catalogue entry whose slug never reached it would go quietly blank."""
    with open(path, encoding="utf-8") as f:
        catalog = json.load(f)
    with open(os.path.join(ROOT, "data", "evolutions.json"), encoding="utf-8") as f:
        data = json.load(f)

    known = set(data["lines"])
    in_a_chain = {name for chain in data["chains"] for e in chain["edges"]
                  for name in (e["from"]["species"], e["to"]["species"])}

    missed = sorted({e["form"] for e in catalog["entries"]
                     if e["form"] not in known and e["species"] in in_a_chain})
    # Whatever is left evolves neither way despite sharing a chain with things
    # that do. Pinned as a set so a rule change has to account for each one
    # rather than growing the list unnoticed.
    assert set(missed) <= EVOLVES_NEITHER_WAY, sorted(set(missed) - EVOLVES_NEITHER_WAY)


# Forms in a chain that belong to no edge of it, which is the form rule getting
# the regional lookalikes right rather than losing them. Every edge in these
# chains is gated to the other form: only Galarian Corsola becomes Cursola, only
# Galarian Farfetch'd becomes Sirfetch'd, only Hisuian Qwilfish becomes Overqwil
# and only White-Striped Basculin becomes Basculegion. Eternal Flower Floette is
# the one that is not regional and the one that is most obviously right.
EVOLVES_NEITHER_WAY = {
    "basculin-blue-striped", "basculin-red-striped", "corsola", "farfetchd",
    "floette-eternal", "qwilfish",
}
