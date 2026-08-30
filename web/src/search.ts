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

const titleise = (slug: string) =>
  slug
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ");

function matches(entry: PlacedEntry, query: string): boolean {
  const q = query.toLowerCase();
  return (
    entry.species.toLowerCase().includes(q) ||
    entry.display_name.toLowerCase().includes(q) ||
    entry.form.toLowerCase().includes(q)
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
        displaySpecies: titleise(entry.species),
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
