/** Mainline Switch boxes are 6 wide; Pokémon HOME on mobile is 5 wide. */
export type BoxWidth = 6 | 5;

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
