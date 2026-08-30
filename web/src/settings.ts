import type { Entry, ReduceLevel, Settings } from "./types";

const REDUCE_RANK: Record<ReduceLevel, number> = { one: 0, reduced: 1, all: 2 };

/**
 * Defaults deliberately match src/livingdex/settings.py. A legendary occupies as
 * many slots as it can be caught times per save, which is one; every gender
 * difference and form counts; a species in several dexes gets a slot in each.
 */
export function defaultSettings(): Settings {
  return {
    legendary_forms: "one",
    gender_differences: true,
    dlc_repeats: true,
    appendix: false,
    reduce: { alcremie: "all", unown: "all", vivillon: "all" },
    offset_boxes: 0,
  };
}

/**
 * Whether one catalogue entry earns a slot.
 *
 * Mirrors `includes` in src/livingdex/settings.py. The two implementations are
 * pinned together by web/src/conformance.test.ts, which replays fixtures
 * generated from the Python side.
 */
export function includes(entry: Entry, s: Settings): boolean {
  if (entry.appendix && !s.appendix) return false;
  if (entry.legendary_alt && s.legendary_forms !== "all") return false;
  if (entry.gender === "F" && !s.gender_differences) return false;
  if (entry.repeat && !s.dlc_repeats) return false;
  if (entry.reducible) {
    const level = s.reduce[entry.reducible] ?? "all";
    if (entry.reduce_rank > REDUCE_RANK[level]) return false;
  }
  return true;
}
