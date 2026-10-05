import { describe, expect, it } from "vitest";
import { computeLayout, defaultSettings, type Settings } from "../layout";
import { CATALOGS } from "../testCatalogs";
import { formsOf, sexesOf } from "./SexLooks";

const sv = (overrides: Partial<Settings> = {}) =>
  computeLayout(CATALOGS["scarlet-violet"], { ...defaultSettings(), ...overrides });
const placed = (layout: ReturnType<typeof sv>, id: string) =>
  layout.entries.find((e) => e.id === id)!;

describe("sexesOf", () => {
  it("gives both looks, male first, from either one", () => {
    const layout = sv();
    for (const id of ["meowstic-male", "meowstic-female"]) {
      const sexes = sexesOf(layout, placed(layout, id));
      expect(sexes?.map((s) => [s.entry.id, s.note])).toEqual([
        ["meowstic-male", "Mostly dark blue"],
        ["meowstic-female", "Mostly white"],
      ]);
    }
  });

  it("describes each regional form's own difference", () => {
    const layout = sv();
    const notes = (id: string) => sexesOf(layout, placed(layout, id))?.map((s) => s.entry.id);
    expect(notes("sneasel:f")).toEqual(["sneasel:m", "sneasel:f"]);
    expect(notes("sneasel-hisui:m")).toEqual(["sneasel-hisui:m", "sneasel-hisui:f"]);
  });

  it("shows the back where the front hides the difference", () => {
    const layout = sv();
    const sexes = sexesOf(layout, placed(layout, "torchic:m"));
    expect(sexes?.every((s) => s.picture?.startsWith("/sprites/bulbapedia-HOME0255"))).toBe(true);
  });

  it("stays quiet when the female has no slot", () => {
    const layout = sv({ gender_differences: false });
    expect(sexesOf(layout, placed(layout, "sneasel:m"))).toBeNull();
  });

  it("stays quiet for a species that looks the same either way", () => {
    const layout = sv();
    expect(sexesOf(layout, layout.entries[0])).toBeNull();
  });
});

describe("formsOf", () => {
  it("tells Sinistea's forms apart by the stamp under the base", () => {
    const layout = sv();
    const forms = formsOf(layout, placed(layout, "sinistea-antique"));
    expect(forms?.map((f) => [f.entry.id, f.note])).toEqual([
      ["sinistea-phony", "No stamp under its base"],
      ["sinistea-antique", "Stamp under its base"],
    ]);
    expect(forms?.every((f) => f.picture)).toBe(true);
  });

  it("draws Pumpkaboo's sizes to scale, smallest first", () => {
    const layout = computeLayout(CATALOGS["x-y"], defaultSettings());
    const forms = formsOf(layout, placed(layout, "pumpkaboo-average"));
    expect(forms?.map((f) => f.scale)).toEqual([0.375, 0.5, 0.625, 1]);
  });

  it("stays quiet for forms that look different", () => {
    const layout = sv();
    expect(formsOf(layout, placed(layout, "oricorio-baile"))).toBeNull();
  });
});
