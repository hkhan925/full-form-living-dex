import type { Layout } from "./layout";

export interface Progress {
  /** Caught slots in each box that holds any. */
  boxes: Map<number, number>;
  /** Boxes whose every filled slot is caught. */
  done: Set<number>;
  /** Caught slots in each dex. */
  dexes: Map<string, number>;
  total: number;
}

/** How far along the dex is. Marks are kept by entry id, so a form a setting
 * hides keeps its mark but is not counted. */
export function progress(layout: Layout, caught: ReadonlySet<string>): Progress {
  const boxes = new Map<number, number>();
  const filled = new Map<number, number>();
  const dexes = new Map<string, number>();
  let total = 0;
  for (const entry of layout.entries) {
    filled.set(entry.box, (filled.get(entry.box) ?? 0) + 1);
    if (!caught.has(entry.id)) continue;
    boxes.set(entry.box, (boxes.get(entry.box) ?? 0) + 1);
    dexes.set(entry.dex, (dexes.get(entry.dex) ?? 0) + 1);
    total += 1;
  }
  const done = new Set([...filled].filter(([box, n]) => boxes.get(box) === n).map(([box]) => box));
  return { boxes, done, dexes, total };
}
