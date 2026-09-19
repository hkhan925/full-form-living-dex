import type { Gender } from "./gender";
import type { PlacedEntry } from "./types";

/**
 * How a run of slots is written out.
 *
 * A run that stays inside one box needs the box named once; a run that crosses
 * a boundary needs both, or the label is nonsense. Three of Alcremie's seven
 * sweets cross one, so "Box 8 · 23–1" is a shape this has to not produce.
 */
export function spanLabel(first: PlacedEntry, last: PlacedEntry): string {
  if (first.position === last.position) {
    return `Box ${first.box} · slot ${first.slot}`;
  }
  if (first.box === last.box) {
    return `Box ${first.box} · slots ${first.slot}–${last.slot}`;
  }
  return `Box ${first.box} · slot ${first.slot} → Box ${last.box} · slot ${last.slot}`;
}

/**
 * The headline answer, split so the box can be set larger than the slots.
 *
 * A run inside one box leads with that box; a run across several leads with the
 * range, because which boxes to clear is the first thing you need to know.
 */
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

/** "alcremie" -> "Alcremie", "mr-mime" -> "Mr Mime". */
export const titleise = (slug: string) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

/**
 * The part of a display name that distinguishes it from its siblings.
 *
 * "Alcremie (Ruby Cream Strawberry Sweet)" -> "Ruby Cream Strawberry Sweet";
 * a species with one form has nothing to add, so it returns null and the row
 * falls back to the species name.
 */
export function formLabel(displayName: string): string | null {
  const open = displayName.indexOf("(");
  if (open === -1 || !displayName.endsWith(")")) return null;
  return displayName.slice(open + 1, -1);
}

/**
 * A form label broken into its comma-separated parts, each marked for whether
 * it is the gender.
 *
 * "Hisuian, ♀" is two facts sharing a label, and only the second one is pink.
 * Everything else passes through untouched and unreordered, which is the whole
 * requirement: "Ruby Cream Strawberry Sweet" has no comma and "Paldean, Aqua
 * Breed" has one without a gender in it.
 */
export function labelParts(
  label: string,
): { text: string; gender: Gender | null }[] {
  return label.split(", ").map((text) => ({
    text,
    gender:
      text === "♂" || text === "Male"
        ? "M"
        : text === "♀" || text === "Female"
          ? "F"
          : null,
  }));
}

/** Pluralise a count of things: 1 form, 63 forms. */
export const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
