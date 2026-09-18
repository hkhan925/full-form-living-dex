/**
 * Where to read more about a species.
 *
 * The app answers "which box, which slot" and nothing else, so everything the
 * species itself is - what it evolves from, where it is found, which games it
 * appears in - lives one click away rather than being restated here.
 *
 * Bulbapedia titles every species page "<Name> (Pokémon)", and PokeAPI's slug
 * is that name lowercased with punctuation stripped and spaces hyphenated.
 * That reverses cleanly for all but the names that lost something in the trip:
 * a full stop, a colon, an apostrophe, an accent, a gender symbol, or a hyphen
 * that was never a space. Those are listed below.
 *
 * Checked against the Bulbapedia API: all 977 species across the four
 * catalogues resolve to an existing page, with no redirect in between.
 */

/**
 * Slugs whose Bulbapedia title is not the slug with its hyphens opened out.
 *
 * The apostrophes are the straight ASCII kind deliberately - Bulbapedia titles
 * these pages "Farfetch'd", where PokeAPI's own English name uses a typographic
 * apostrophe. Substituting one for the other is a dead link.
 */
const TITLES: Record<string, string> = {
  "chi-yu": "Chi-Yu",
  "chien-pao": "Chien-Pao",
  farfetchd: "Farfetch'd",
  flabebe: "Flabébé",
  "hakamo-o": "Hakamo-o",
  "ho-oh": "Ho-Oh",
  "jangmo-o": "Jangmo-o",
  "kommo-o": "Kommo-o",
  "mime-jr": "Mime Jr.",
  "mr-mime": "Mr. Mime",
  "mr-rime": "Mr. Rime",
  "nidoran-f": "Nidoran♀",
  "nidoran-m": "Nidoran♂",
  "porygon-z": "Porygon-Z",
  sirfetchd: "Sirfetch'd",
  "ting-lu": "Ting-Lu",
  "type-null": "Type: Null",
  "wo-chien": "Wo-Chien",
};

/** The name Bulbapedia files a species under. */
export function bulbapediaTitle(species: string): string {
  return (
    TITLES[species] ??
    species
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ")
  );
}

/**
 * The species page, not the form. A form is a section of its species' page, and
 * the anchors are written per form in prose rather than derived from anything,
 * so aiming at one would be guesswork that silently lands at the top anyway.
 */
export function bulbapediaUrl(species: string): string {
  const page = `${bulbapediaTitle(species)} (Pokémon)`.replace(/ /g, "_");
  return `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(page)}`;
}
