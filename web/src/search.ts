import type { Layout, PlacedEntry } from "./types";

/**
 * Name search and number search are different questions.
 *
 * Searching "applin" finds one species in several dexes - the multi-dex answer
 * the Gen 8/9 DLC problem demands. Searching "100" finds several *unrelated*
 * species that happen to share a dex number across sections. The UI has to say
 * which of those it is doing.
 */
export type SearchKind = "name" | "number";

export interface Group {
  key: string;
  species: string;
  displaySpecies: string;
  dex: string;
  dexNo: number;
  entries: PlacedEntry[];
}

export interface SearchResult {
  kind: SearchKind;
  query: string;
  groups: Group[];
  /** Distinct species found - >1 on a number search means unrelated hits. */
  speciesCount: number;
}

/**
 * A name reduced to what someone can actually type.
 *
 * Names are spelt the way the games spell them - Flabébé, Farfetch'd, Nidoran♀
 * - and none of those characters are on a keyboard. Accents come off, the
 * apostrophe closes up rather than splitting the word in two, and everything
 * else that is not a letter or a digit becomes a space.
 */
export const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['\u2018\u2019\u02bc]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

function matches(entry: PlacedEntry, query: string): boolean {
  const q = fold(query);
  // The slug stays in the set alongside the names. "Nidoran♀" folds to
  // "nidoran", so "nidoran f" reaches it through "nidoran-f" and nothing else.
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
    : layout.entries.filter((e) => matches(e, query));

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
