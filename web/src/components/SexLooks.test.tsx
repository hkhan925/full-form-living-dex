import { describe, expect, it } from "vitest";
import { computeLayout, defaultSettings, type Settings } from "../layout";
import { CATALOGS } from "../testCatalogs";
import { sexesOf } from "./SexLooks";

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

  it("stays quiet when the female has no slot", () => {
    const layout = sv({ gender_differences: false });
    expect(sexesOf(layout, placed(layout, "sneasel:m"))).toBeNull();
  });

  it("stays quiet for a species that looks the same either way", () => {
    const layout = sv();
    expect(sexesOf(layout, layout.entries[0])).toBeNull();
  });
});
