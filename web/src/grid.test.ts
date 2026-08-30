import { describe, expect, it } from "vitest";
import { gridCoords } from "./grid";
import { boxOf, slotOf } from "./layout";

describe("box arithmetic", () => {
  it("maps positions to boxes and slots", () => {
    expect([boxOf(1), slotOf(1)]).toEqual([1, 1]);
    expect([boxOf(30), slotOf(30)]).toEqual([1, 30]);
    expect([boxOf(31), slotOf(31)]).toEqual([2, 1]);
    // The example that started this project, corrected: 219 is box 8, not 7.
    expect([boxOf(219), slotOf(219)]).toEqual([8, 9]);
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
