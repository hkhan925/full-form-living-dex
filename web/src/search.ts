import type { Catalog, GameId } from "./catalog";
import { computeLayout, type Layout, type PlacedEntry, type Settings } from "./layout";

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

/** Edits (insert, delete, swap two letters, change one) between a and b, or
 * limit + 1 once that is certainly exceeded. */
export function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        row[j] = Math.min(row[j], before[j - 2] + 1);
      }
    }
    if (Math.min(...row) > limit) return limit + 1;
    [before, prev] = [prev, row];
  }
  return Math.min(prev[b.length], limit + 1);
}

/** Typos forgiven: none under 4 letters, where one edit reaches too many names. */
const tolerance = (q: string) => (q.length < 4 ? 0 : q.length < 8 ? 1 : 2);

/** Only when nothing matches as typed, and only the species nearest the query,
 * so "charzard" finds Charizard. */
function nearest(entries: PlacedEntry[], q: string): PlacedEntry[] {
  const limit = tolerance(q);
  if (!limit) return [];
  const cost = new Map<string, number>();
  for (const e of entries) {
    if (!cost.has(e.species)) {
      cost.set(
        e.species,
        Math.min(distance(q, fold(e.species_name), limit), distance(q, fold(e.species), limit)),
      );
    }
  }
  const best = Math.min(...cost.values());
  return best > limit ? [] : entries.filter((e) => cost.get(e.species) === best);
}

function hitsFor(layout: Layout, query: string): PlacedEntry[] {
  if (/^\d+$/.test(query)) return layout.entries.filter((e) => e.dex_no === Number(query));
  const q = fold(query);
  const exact = layout.entries.filter((e) => matches(e, q));
  return exact.length ? exact : nearest(layout.entries, q);
}

export function search(layout: Layout, raw: string): SearchResult | null {
  const query = raw.trim();
  if (!query) return null;

  const isNumber = /^\d+$/.test(query);
  const hits = hitsFor(layout, query);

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

/** Where a search that found nothing in one game lands in another. */
export interface Elsewhere {
  game: GameId;
  box: number;
  /** The first form found, for its sprite. */
  entry: PlacedEntry;
}

/** The first hit in each game, under that game's own settings, so the box is
 * the one switching to it shows. */
export function searchElsewhere(
  raw: string,
  catalogs: Catalog[],
  settingsOf: (game: GameId) => Settings,
): Elsewhere[] {
  const query = raw.trim();
  if (!query) return [];
  return catalogs.flatMap((catalog) => {
    const layout = computeLayout(catalog, settingsOf(catalog.game));
    const first = search(layout, query)?.groups[0]?.entries[0];
    return first ? [{ game: catalog.game, box: first.box, entry: first }] : [];
  });
}
