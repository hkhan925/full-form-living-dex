import { describe, expect, it } from "vitest";
import { progress } from "./caught";
import { computeLayout, defaultSettings } from "./layout";
import { CATALOGS } from "./testCatalogs";

const catalog = CATALOGS["legends-za"];
const layout = computeLayout(catalog, defaultSettings());

describe("progress", () => {
  it("counts per box, per dex and in all, and marks a box done once every slot is caught", () => {
    const first = layout.entries.filter((e) => e.box === 1);
    const caught = new Set([...first.map((e) => e.id), layout.entries[40].id]);
    const p = progress(layout, caught);
    expect(p.total).toBe(first.length + 1);
    expect(p.boxes.get(1)).toBe(first.length);
    expect(p.boxes.get(2)).toBe(1);
    expect(p.done).toEqual(new Set([1]));
    expect(p.dexes.get(first[0].dex)).toBe(first.length + 1);
  });

  it("keeps the mark on a form a setting hides, without counting it", () => {
    const female = layout.entries.find((e) => e.gender === "F")!;
    const caught = new Set([female.id]);
    const without = computeLayout(catalog, { ...defaultSettings(), gender_differences: false });
    expect(progress(without, caught).total).toBe(0);
    expect(progress(layout, caught).total).toBe(1);
  });

  it("follows the form, not the slot, when a setting shifts the boxes", () => {
    const last = layout.entries[layout.entries.length - 1];
    const without = computeLayout(catalog, { ...defaultSettings(), gender_differences: false });
    const moved = without.entries.find((e) => e.id === last.id)!;
    expect(moved.position).not.toBe(last.position);
    expect(progress(without, new Set([last.id])).boxes.get(moved.box)).toBe(1);
  });
});
