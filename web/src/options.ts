import type { Catalog, ReduceLevel } from "./catalog";
import { sectionsOf, type Settings } from "./layout";

/**
 * What each setting would change in one game, read from its catalogue, so the
 * settings panel offers only what applies and labels it with real counts.
 */
export interface Options {
  legendary: { extra: number; species: string[] };
  gender: { species: number };
  repeats: { slots: number };
  /** Species in the national dex, and the labels of the dexes it replaces. */
  national: { species: number; replaces: string[] };
  appendix: { names: string[] };
  reducible: {
    species: string;
    label: string;
    forms: number;
    /** Most first, as the panel lists them, with the slots each leaves. */
    levels: { level: ReduceLevel; slots: number }[];
  }[];
}

/** Counts follow the dexes the national dex setting leaves in. */
export function optionsFor(catalog: Catalog, settings: Pick<Settings, "national_dex">): Options {
  const legendary = new Set<string>();
  let legendaryExtra = 0;
  const gendered = new Set<string>();
  let repeats = 0;
  const appendix: string[] = [];
  const sets = new Map<string, { label: string; ranks: number[] }>();

  const national = catalog.sections.filter((sec) => sec.national);
  const nationalSpecies = new Set(national.flatMap((sec) => sec.entries.map((e) => e.species)));

  for (const e of sectionsOf(catalog, settings).flatMap((sec) => sec.entries)) {
    if (e.legendary_alt) {
      legendaryExtra += 1;
      legendary.add(e.species_name);
    }
    if (e.gender === "F") gendered.add(e.species);
    if (e.repeat) repeats += 1;
    if (e.appendix) appendix.push(e.display_name);
    if (e.reducible) {
      const set = sets.get(e.reducible) ?? { label: e.species_name, ranks: [0, 0, 0] };
      set.ranks[e.reduce_rank ?? 0] += 1;
      sets.set(e.reducible, set);
    }
  }

  return {
    legendary: { extra: legendaryExtra, species: [...legendary] },
    gender: { species: gendered.size },
    repeats: { slots: repeats },
    national: {
      species: nationalSpecies.size,
      replaces: national.length ? catalog.sections.filter((sec) => !sec.national).map((sec) => sec.label) : [],
    },
    appendix: { names: appendix },
    reducible: Object.entries(catalog.reducible)
      .filter(([species]) => sets.has(species))
      .map(([species, levels]) => {
        const { label, ranks } = sets.get(species)!;
        const slots = { one: ranks[0], reduced: ranks[0] + ranks[1], all: ranks[0] + ranks[1] + ranks[2] };
        return {
          species,
          label,
          forms: slots.all,
          levels: [...levels].reverse().map((level) => ({ level, slots: slots[level] })),
        };
      }),
  };
}
