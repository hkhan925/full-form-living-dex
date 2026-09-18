/**
 * Where to read more about a species.
 *
 * The app answers "which box, which slot" and nothing else, so everything the
 * species itself is - what it evolves from, where it is found, which games it
 * appears in - lives one click away rather than being restated here.
 *
 * Bulbapedia titles every species page "<Name> (Pokémon)", so the name the
 * catalogue already carries is the link. The one difference is the apostrophe:
 * PokeAPI writes Farfetch’d typographically and Bulbapedia files the article
 * under the straight one, with the curly title left as a redirect.
 *
 * Checked with scripts/check_bulbapedia.py: all 977 species across the four
 * catalogues resolve to an existing page, none of them through a redirect.
 */

/** Straightened, because a curly apostrophe is not what the article is filed under. */
const straighten = (name: string) => name.replace(/[\u2018\u2019\u02bc]/g, "'");

/**
 * The species page, not the form. A form is a section of its species' page, and
 * the anchors are written per form in prose rather than derived from anything,
 * so aiming at one would be guesswork that silently lands at the top anyway.
 */
export function bulbapediaUrl(speciesName: string): string {
  const page = `${straighten(speciesName)} (Pokémon)`.replace(/ /g, "_");
  return `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(page)}`;
}
