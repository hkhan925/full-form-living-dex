import { describe, expect, it } from "vitest";
import { boxOf, gridCoords, slotOf, withOffset } from "./grid";
import type { Entry } from "./types";

const entry = (position: number): Entry => ({
  species: "furfrou",
  variety: "furfrou",
  form: "furfrou-kabuki",
  gender: null,
  display_name: "Furfrou (Kabuki)",
  sprite_url: "",
  sprite_tier: "pixel",
  dex: "lumiose-city",
  dex_no: 158,
  position,
  box: boxOf(position),
  slot: slotOf(position),
});

describe("box arithmetic", () => {
  it("maps positions to boxes and slots", () => {
    expect([boxOf(1), slotOf(1)]).toEqual([1, 1]);
    expect([boxOf(30), slotOf(30)]).toEqual([1, 30]);
    expect([boxOf(31), slotOf(31)]).toEqual([2, 1]);
    // The example that started this project, corrected: 219 is box 8, not 7.
    expect([boxOf(219), slotOf(219)]).toEqual([8, 9]);
  });

  it("shifts uniformly by whole boxes when offset", () => {
    const shifted = withOffset(entry(200), 3);
    expect(shifted.position).toBe(290);
    expect([shifted.box, shifted.slot]).toEqual([10, 20]);
  });

  it("leaves the slot unchanged when offsetting, only the box", () => {
    const original = entry(200);
    const shifted = withOffset(original, 3);
    expect(shifted.slot).toBe(original.slot);
    expect(shifted.box).toBe(original.box + 3);
  });
});

describe("grid rendering", () => {
  it("places slot 7 differently at each box width", () => {
    // Slot number is invariant; only the rendering changes.
    expect(gridCoords(7, 6)).toEqual({ row: 2, col: 1 });
    expect(gridCoords(7, 5)).toEqual({ row: 2, col: 2 });
  });

  it("fills corners correctly", () => {
    expect(gridCoords(1, 6)).toEqual({ row: 1, col: 1 });
    expect(gridCoords(6, 6)).toEqual({ row: 1, col: 6 });
    expect(gridCoords(30, 6)).toEqual({ row: 5, col: 6 });
    expect(gridCoords(30, 5)).toEqual({ row: 6, col: 5 });
  });
});
