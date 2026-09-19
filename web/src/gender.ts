import type { Entry } from "./types";

export type Gender = "M" | "F";

export const GENDER_SYMBOL: Record<Gender, string> = { M: "♂", F: "♀" };

/**
 * Gender is spelled two ways in the catalogue and this is the one place that
 * knows it.
 *
 * Most species carry a flag - Venusaur is one entry per sex, `gender: "F"`.
 * Seven spell it as a form instead: `pyroar-female` is its own form slug and
 * the entry's gender is null, because to PokeAPI the sexes are different
 * Pokemon rather than one Pokemon with a marking. Both are the same fact to
 * someone filling a box, so both answer here.
 *
 * Read off the suffix rather than a list of the seven, so a species that spells
 * it that way in a later game is covered without anyone remembering to add it.
 */
export function genderOf(entry: Pick<Entry, "gender" | "form">): Gender | null {
  if (entry.gender) return entry.gender;
  if (entry.form.endsWith("-female")) return "F";
  if (entry.form.endsWith("-male")) return "M";
  return null;
}
