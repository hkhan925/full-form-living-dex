import type { Catalog, ReduceLevel } from "./types";
import { REDUCIBLE } from "./types";

/**
 * What a setting would actually do *to this game*.
 *
 * Each game's dex has its own shape, so a toggle is only worth offering when it
 * can change something here, and its description has to describe this game.
 * Generic copy goes stale in a way that is quietly wrong - Ogerpon is only in
 * Scarlet/Violet, Urshifu only in Sword/Shield, Eternal Flower Floette only in
 * Legends Z-A - so the examples are read out of the catalogue rather than
 * written down per game.
 */

export interface ReducibleInfo {
  species: string;
  label: string;
  levels: ReduceLevel[];
  count: number;
  /** Slots each level would leave, so the control can be labelled in slots. */
  counts: Record<ReduceLevel, number>;
}

export interface Applicability {
  legendary: { applies: boolean; extra: number; examples: string[]; more: number };
  gender: { applies: boolean; species: number };
  repeats: { applies: boolean; slots: number };
  appendix: { applies: boolean; names: string[] };
  reducible: ReducibleInfo[];
}

const titleise = (slug: string) =>
  slug
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");

export function applicabilityOf(catalog: Catalog): Applicability {
  const entries = catalog.entries;

  const legendarySpecies: string[] = [];
  let legendaryExtra = 0;
  const genderSpecies = new Set<string>();
  let repeatSlots = 0;
  const appendixNames: string[] = [];
  const reducibleCounts = new Map<string, number>();
  // reduce_rank mirrors REDUCE_RANK in settings.ts: 0 keeps one, 1 keeps the
  // reduced set, 2 keeps everything. Counting by rank gives each level's size.
  const byRank = new Map<string, number[]>();

  for (const e of entries) {
    if (e.legendary_alt) {
      legendaryExtra += 1;
      if (!legendarySpecies.includes(e.species)) legendarySpecies.push(e.species);
    }
    if (e.gender === "F") genderSpecies.add(e.species);
    if (e.repeat) repeatSlots += 1;
    if (e.appendix) appendixNames.push(e.display_name);
    if (e.reducible) {
      reducibleCounts.set(e.reducible, (reducibleCounts.get(e.reducible) ?? 0) + 1);
      const ranks = byRank.get(e.reducible) ?? [0, 0, 0];
      ranks[Math.min(2, Math.max(0, e.reduce_rank))] += 1;
      byRank.set(e.reducible, ranks);
    }
  }

  return {
    legendary: {
      applies: legendaryExtra > 0,
      extra: legendaryExtra,
      examples: legendarySpecies.slice(0, 3).map(titleise),
      more: Math.max(0, legendarySpecies.length - 3),
    },
    gender: { applies: genderSpecies.size > 0, species: genderSpecies.size },
    repeats: { applies: repeatSlots > 0, slots: repeatSlots },
    appendix: { applies: appendixNames.length > 0, names: appendixNames },
    reducible: REDUCIBLE.filter((r) => reducibleCounts.has(r.species)).map((r) => {
      const ranks = byRank.get(r.species) ?? [0, 0, 0];
      return {
        ...r,
        count: reducibleCounts.get(r.species)!,
        counts: {
          one: ranks[0],
          reduced: ranks[0] + ranks[1],
          all: ranks[0] + ranks[1] + ranks[2],
        },
      };
    }),
  };
}

/** "Zygarde, Genesect and Hoopa" / "Zygarde, Genesect, Hoopa and 2 others" */
export function listNames(names: string[], more: number): string {
  const all = more > 0 ? [...names, `${more} other${more === 1 ? "" : "s"}`] : names;
  if (all.length === 0) return "";
  if (all.length === 1) return all[0];
  return `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
}
