import { includes } from "./settings";
import type { Catalog, Layout, PlacedEntry, Settings } from "./types";

export const BOX_SIZE = 30;

export const boxOf = (position: number) =>
  Math.floor((position - 1) / BOX_SIZE) + 1;

export const slotOf = (position: number) => ((position - 1) % BOX_SIZE) + 1;

const padToBox = (total: number) => Math.ceil(total / BOX_SIZE) * BOX_SIZE;

/**
 * Select entries, then number them into boxes.
 *
 * Each dex section opens on a clean box, so the running total is padded up to a
 * whole box before the next one starts. An offset of N is a uniform +30N, which
 * preserves those clean starts rather than disturbing them.
 *
 * Mirrors compute_layout in src/livingdex/layout.py.
 */
export function computeLayout(catalog: Catalog, s: Settings): Layout {
  const byDex = new Map<string, typeof catalog.entries>();
  for (const entry of catalog.entries) {
    const list = byDex.get(entry.dex);
    if (list) list.push(entry);
    else byDex.set(entry.dex, [entry]);
  }

  const entries: PlacedEntry[] = [];
  const sections: Layout["sections"] = [];
  let cursor = s.offset_boxes * BOX_SIZE;

  for (const section of catalog.sections) {
    const chosen = (byDex.get(section.dex) ?? []).filter((e) => includes(e, s));
    const start = cursor + 1;
    chosen.forEach((entry, i) => {
      const position = start + i;
      entries.push({
        ...entry,
        position,
        box: boxOf(position),
        slot: slotOf(position),
      });
    });
    cursor += chosen.length;
    sections.push({
      dex: section.dex,
      label: section.label,
      entries: chosen.length,
      start_position: start,
      start_box: boxOf(start),
      start_slot: slotOf(start),
      end_position: cursor,
      end_box: chosen.length ? boxOf(cursor) : boxOf(start),
      end_slot: chosen.length ? slotOf(cursor) : 0,
    });
    cursor = padToBox(cursor);
  }

  return {
    game: catalog.game,
    sections,
    total_entries: entries.length,
    entries,
  };
}

/** Highest box the layout reaches, so browsing knows where to stop. */
export function boxCount(layout: Layout): number {
  const last = layout.sections[layout.sections.length - 1];
  return Math.max(1, last?.end_box ?? 1);
}

/** Every entry in a given box, keyed by slot. */
export function boxContents(layout: Layout, box: number) {
  const map = new Map<number, PlacedEntry>();
  for (const entry of layout.entries) {
    if (entry.box === box) map.set(entry.slot, entry);
  }
  return map;
}

/**
 * Every slot the same species holds in the same dex.
 *
 * Grouped by dex rather than globally: a species in the base dex and a DLC dex
 * occupies two unrelated runs, and calling them one run would report a span
 * covering most of the game.
 */
export function runOf(layout: Layout, entry: PlacedEntry): PlacedEntry[] {
  return layout.entries.filter(
    (e) => e.dex === entry.dex && e.species === entry.species,
  );
}
