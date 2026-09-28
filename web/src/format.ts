import type { Entry, Gender } from "./catalog";
import type { PlacedEntry } from "./layout";

/** "Box 8 · slots 14–22", or both boxes when a run crosses a boundary. */
export function spanLabel(first: PlacedEntry, last: PlacedEntry): string {
  if (first.position === last.position) return `Box ${first.box} · slot ${first.slot}`;
  if (first.box === last.box) return `Box ${first.box} · slots ${first.slot}–${last.slot}`;
  return `Box ${first.box} · slot ${first.slot} → Box ${last.box} · slot ${last.slot}`;
}

/** The headline answer, split so the box can be set larger than the slots. */
export function spanParts(first: PlacedEntry, last: PlacedEntry) {
  if (first.box === last.box) {
    return {
      lead: `Box ${first.box}`,
      detail:
        first.position === last.position
          ? `slot ${first.slot}`
          : `slots ${first.slot} – ${last.slot}`,
    };
  }
  return {
    lead: `Boxes ${first.box}–${last.box}`,
    detail: `slot ${first.slot} → slot ${last.slot}`,
  };
}

/** "Alcremie (Ruby Cream Strawberry Sweet)" -> "Ruby Cream Strawberry Sweet". */
export function formLabel(displayName: string): string | null {
  const open = displayName.indexOf("(");
  if (open === -1 || !displayName.endsWith(")")) return null;
  return displayName.slice(open + 1, -1);
}

/** A form label split on commas, with the gender part marked: "Hisuian, ♀". */
export function labelParts(label: string): { text: string; gender: Gender | null }[] {
  return label.split(", ").map((text) => ({
    text,
    gender:
      text === "♂" || text === "Male" ? "M" : text === "♀" || text === "Female" ? "F" : null,
  }));
}

/** "Meganium (♀)" -> "Meganium (Female)", as Pyroar spells it: screen readers skip the symbols. */
export function spokenName(displayName: string): string {
  return displayName.replace(/♂/g, "Male").replace(/♀/g, "Female");
}

export const GENDER_SYMBOL: Record<Gender, string> = { M: "♂", F: "♀" };

/**
 * An entry's sex. Most species carry it as a flag; a few (Pyroar, Meowstic,
 * Oinkologne...) are separate `-male`/`-female` forms with no flag.
 */
export function genderOf(entry: Pick<Entry, "gender" | "form">): Gender | null {
  if (entry.gender) return entry.gender;
  if (entry.form.endsWith("-female")) return "F";
  if (entry.form.endsWith("-male")) return "M";
  return null;
}

/**
 * The species' Bulbapedia page. Titles use a straight apostrophe where PokéAPI
 * writes Farfetch’d with a curly one; `livingdex check-links` checks them all.
 */
export function bulbapediaUrl(speciesName: string): string {
  const page = `${speciesName.replace(/[‘’ʼ]/g, "'")} (Pokémon)`;
  return `https://bulbapedia.bulbagarden.net/wiki/${encodeURIComponent(page.replace(/ /g, "_"))}`;
}

/** 1 form, 63 forms. */
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/** "Zygarde, Genesect and Hoopa", or "... and 2 others". */
export function listNames(names: string[], more = 0): string {
  const all = more > 0 ? [...names, plural(more, "other")] : names;
  if (all.length <= 1) return all[0] ?? "";
  return `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
}
