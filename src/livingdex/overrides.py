"""Sprites sourced from Bulbapedia, for the entries PokeAPI cannot tell apart.

Female artwork does not exist in PokeAPI's sprite set at any path - not under
`official-artwork/668-female.png`, not under `official-artwork/female/668.png`,
not anywhere. Only a HOME render and a 96px pixel sprite. Pyroar, Frillish and
Jellicent are worse off still, because they spell gender as a *form* rather than
a flag, so their entries carry no gender at all and sprites.resolve's female
branch never runs for them. All three drew the male picture.

Bulbapedia's archive has the missing files as Sugimori artwork. Checked all 93
female entries across the four catalogues: Unfezant is the only gender-flag
species with artwork of its own, and the other 92 genuinely have none anywhere,
so nothing here is a guess about the rest.

Keyed by file *title* rather than by the hashed upload path, and fetched through
Special:FilePath, which resolves the title at request time. A re-upload moves
the hash and leaves the title alone.
"""

FILE_PATH = "https://archives.bulbagarden.net/wiki/Special:FilePath/"

# (species, form, gender) -> Bulbapedia file. Every one of these is categorised
# as Ken Sugimori artwork, so they all resolve at the 'artwork' tier.
OVERRIDES = {
    # Gender as a form, which is why these three were broken.
    ("pyroar", "pyroar-female", None): "0668Pyroar-Female.png",
    ("frillish", "frillish-female", None): "0592Frillish-Female.png",
    ("jellicent", "jellicent-female", None): "0593Jellicent-Female.png",

    # Gender as a flag. Not broken - it already found the HOME render - but
    # artwork exists and artwork is what this project prefers.
    ("unfezant", "unfezant", "F"): "0521Unfezant-Female.png",
}

# Deliberately not here: Sinistea, Polteageist, Poltchageist and Sinistcha,
# whose antique forms do share a picture with their base form. The marking that
# distinguishes them is on the underside, so the only image that shows it - in
# PokeAPI or on Bulbapedia - is a back-facing HOME render, and a cell facing
# away from you costs more than it buys when the form label already says which
# one it is. Upstream's `854-antique.png` is not an answer either: it is
# pixel-identical to `854.png`, so a cache refetch would change the file
# without changing the picture.


def lookup(species, form_slug, gender):
    """(url, tier) for an overridden entry, or None to use the PokeAPI chain."""
    name = OVERRIDES.get((species, form_slug, gender))
    return None if name is None else (FILE_PATH + name, "artwork")
