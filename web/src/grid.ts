import type { Entry } from "./types";

export const BOX_SIZE = 30;

/** Mainline Switch boxes are 6 wide; Pokémon HOME on mobile is 5 wide. */
export type BoxWidth = 6 | 5;

export const boxOf = (position: number) =>
  Math.floor((position - 1) / BOX_SIZE) + 1;

export const slotOf = (position: number) =>
  ((position - 1) % BOX_SIZE) + 1;

/**
 * Layouts are generated at offset 0. An offset of N leaves N blank "inbox"
 * boxes in front, which is a uniform +30N shift - so it preserves each dex
 * section's clean box start rather than disturbing it.
 */
export function withOffset(entry: Entry, offsetBoxes: number): Entry {
  if (offsetBoxes === 0) return entry;
  const position = entry.position + offsetBoxes * BOX_SIZE;
  return { ...entry, position, box: boxOf(position), slot: slotOf(position) };
}

/**
 * Where a slot sits in the rendered grid.
 *
 * The slot number is invariant - only the rendering changes. Slot 7 is row 2
 * column 1 in a 6-wide box, but row 2 column 2 in a 5-wide one.
 */
export function gridCoords(slot: number, width: BoxWidth) {
  return {
    row: Math.floor((slot - 1) / width) + 1,
    col: ((slot - 1) % width) + 1,
  };
}

/** Every entry occupying the given box, keyed by slot. */
export function boxContents(
  entries: Entry[],
  box: number,
  offsetBoxes: number,
): Map<number, Entry> {
  const map = new Map<number, Entry>();
  for (const e of entries) {
    const shifted = withOffset(e, offsetBoxes);
    if (shifted.box === box) map.set(shifted.slot, shifted);
  }
  return map;
}
