import type { Layout, PlacedEntry } from "./layout";

/**
 * A name finds one species, in every dex it appears in; a number finds every
 * species with that number in any dex, which may be unrelated.
 */
export type SearchKind = "name" | "number";

export interface Group {
  key: string;
  species: string;
  displaySpecies: string;
  dex: string;
  dexLabel: string;
  dexNo: number | null;
  entries: PlacedEntry[];
}

export interface SearchResult {
  kind: SearchKind;
  query: string;
  groups: Group[];
  /** Distinct species found - >1 on a number search means unrelated hits. */
  speciesCount: number;
}

/** A name reduced to what can be typed: "Farfetch’d" -> "farfetchd". */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2018\u2019\u02bc]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function matches(entry: PlacedEntry, q: string): boolean {
  // The slugs too: "Nidoran♀" folds to "nidoran", so only "nidoran-f" matches
  // "nidoran f".
  return (
    fold(entry.species).includes(q) ||
    fold(entry.species_name).includes(q) ||
    fold(entry.display_name).includes(q) ||
    fold(entry.form).includes(q)
  );
}

export function search(layout: Layout, raw: string): SearchResult | null {
  const query = raw.trim();
  if (!query) return null;

  const isNumber = /^\d+$/.test(query);
  const hits = isNumber
    ? layout.entries.filter((e) => e.dex_no === Number(query))
    : layout.entries.filter((e) => matches(e, fold(query)));

  const labels = new Map(layout.sections.map((s) => [s.dex, s.label]));
  const byGroup = new Map<string, Group>();
  for (const entry of hits) {
    const key = `${entry.dex}:${entry.dex_no}:${entry.species}`;
    let group = byGroup.get(key);
    if (!group) {
      group = {
        key,
        species: entry.species,
        displaySpecies: entry.species_name,
        dex: entry.dex,
        dexLabel: labels.get(entry.dex) ?? entry.dex,
        dexNo: entry.dex_no,
        entries: [],
      };
      byGroup.set(key, group);
    }
    group.entries.push(entry);
  }

  const groups = [...byGroup.values()].sort(
    (a, b) => a.entries[0].position - b.entries[0].position,
  );

  return {
    kind: isNumber ? "number" : "name",
    query,
    groups,
    speciesCount: new Set(groups.map((g) => g.species)).size,
  };
}
