import type { Catalog, ReduceLevel } from "./catalog";

/**
 * What each setting would change in one game, read from its catalogue, so the
 * settings panel offers only what applies and labels it with real counts.
 */
export interface Options {
  legendary: { extra: number; species: string[] };
  gender: { species: number };
  repeats: { slots: number };
  appendix: { names: string[] };
  reducible: {
    species: string;
    label: string;
    forms: number;
    /** Most first, as the panel lists them, with the slots each leaves. */
    levels: { level: ReduceLevel; slots: number }[];
  }[];
}

export function optionsFor(catalog: Catalog): Options {
  const legendary = new Set<string>();
  let legendaryExtra = 0;
  const gendered = new Set<string>();
  let repeats = 0;
  const appendix: string[] = [];
  const sets = new Map<string, { label: string; ranks: number[] }>();

  for (const e of catalog.sections.flatMap((s) => s.entries)) {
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
    appendix: { names: appendix },
    reducible: Object.entries(catalog.reducible).map(([species, levels]) => {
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
