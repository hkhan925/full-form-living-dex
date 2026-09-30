import type { Catalog, Entry, ReduceLevel } from "./catalog";
import { type Settings, sectionsOf } from "./layout";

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
  /** Slots that need outside help, and whose they are. */
  outside: { slots: number; species: string[] };
  /** Slots only ever given at an event, and whose they are. */
  gifts: { slots: number; species: string[] };
  /** Slots of species no dex numbers, and whose they are. */
  undexed: { slots: number; species: string[] };
  /** Slots of legendaries no dex places. */
  undexedLegendaries: { slots: number };
  reducible: {
    species: string;
    label: string;
    forms: number;
    /** Most first, as the panel lists them, with the slots each leaves. */
    levels: { level: ReduceLevel; slots: number }[];
  }[];
}

type Gate = "legendary" | "outside" | "undexed" | "undexedLegendary";

/**
 * Counts follow the dexes the national dex setting leaves in. Sneasler is both
 * outside help and unnumbered, so each toggle counts it only while the other
 * lets it in; the same holds between the legendary toggles and outside help.
 */
export function optionsFor(
  catalog: Catalog,
  settings: Pick<
    Settings,
    "national_dex" | "outside_help" | "undexed" | "undexed_legendaries" | "legendary_forms"
  >,
): Options {
  // The gates an entry is behind that are closed, so a toggle counts only
  // the entries it alone would let in.
  const closed = (e: Entry): Gate[] =>
    (
      [
        ["legendary", e.legendary_alt && settings.legendary_forms !== "all"],
        ["outside", e.outside && !settings.outside_help],
        ["undexed", e.undexed && !settings.undexed],
        ["undexedLegendary", e.undexed_legendary && !settings.undexed_legendaries],
      ] as [Gate, boolean | undefined][]
    )
      .filter(([, shut]) => shut)
      .map(([gate]) => gate);
  const onlyBehind = (e: Entry, gate: Gate) => closed(e).every((g) => g === gate);

  const legendary = new Set<string>();
  let legendaryExtra = 0;
  const gendered = new Set<string>();
  let repeats = 0;
  const appendix: string[] = [];
  const outside = { slots: 0, species: new Set<string>() };
  const undexed = { slots: 0, species: new Set<string>() };
  let undexedLegendaries = 0;
  const gifts = { slots: 0, species: new Set<string>() };
  const sets = new Map<string, { label: string; ranks: number[] }>();

  const national = catalog.sections.filter((sec) => sec.national);
  const nationalSpecies = new Set(national.flatMap((sec) => sec.entries.map((e) => e.species)));

  for (const e of sectionsOf(catalog, settings).flatMap((sec) => sec.entries)) {
    if (e.legendary_alt && onlyBehind(e, "legendary")) {
      legendaryExtra += 1;
      legendary.add(e.species_name);
    }
    if (e.gender === "F") gendered.add(e.species);
    if (e.repeat) repeats += 1;
    if (e.appendix) appendix.push(e.display_name);
    if (e.outside && onlyBehind(e, "outside")) {
      outside.slots += 1;
      outside.species.add(e.species_name);
    }
    if (e.gift) {
      gifts.slots += 1;
      gifts.species.add(e.species_name);
    }
    if (e.undexed && onlyBehind(e, "undexed")) {
      undexed.slots += 1;
      undexed.species.add(e.species_name);
    }
    if (e.undexed_legendary && onlyBehind(e, "undexedLegendary")) undexedLegendaries += 1;
    if (e.reducible && (!e.outside || settings.outside_help)) {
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
      replaces: national.length
        ? catalog.sections.filter((sec) => !sec.national).map((sec) => sec.label)
        : [],
    },
    appendix: { names: appendix },
    outside: { slots: outside.slots, species: [...outside.species] },
    gifts: { slots: gifts.slots, species: [...gifts.species] },
    undexed: { slots: undexed.slots, species: [...undexed.species] },
    undexedLegendaries: { slots: undexedLegendaries },
    reducible: Object.entries(catalog.reducible)
      // Nothing to dial down once only one form is left (Vivillon without outside help).
      .filter(
        ([species]) =>
          sets.has(species) && sets.get(species)!.ranks.some((n, rank) => rank > 0 && n > 0),
      )
      .map(([species, levels]) => {
        const { label, ranks } = sets.get(species)!;
        const slots = {
          one: ranks[0],
          reduced: ranks[0] + ranks[1],
          all: ranks[0] + ranks[1] + ranks[2],
        };
        return {
          species,
          label,
          forms: slots.all,
          levels: [...levels].reverse().map((level) => ({ level, slots: slots[level] })),
        };
      }),
  };
}
