import { describe, expect, it } from "vitest";
import { genderOf } from "./gender";
import type { Catalog, Entry } from "./types";

import legendsArceus from "../../data/catalog/legends-arceus.json";
import legendsZa from "../../data/catalog/legends-za.json";
import scarletViolet from "../../data/catalog/scarlet-violet.json";
import swordShield from "../../data/catalog/sword-shield.json";

const CATALOGS: [string, Catalog][] = [
  ["sword-shield", swordShield as unknown as Catalog],
  ["scarlet-violet", scarletViolet as unknown as Catalog],
  ["legends-za", legendsZa as unknown as Catalog],
  ["legends-arceus", legendsArceus as unknown as Catalog],
];

const entry = (form: string, gender: Entry["gender"]) =>
  ({ form, gender }) as Entry;

describe("genderOf", () => {
  it("reads the flag where there is one", () => {
    expect(genderOf(entry("venusaur", "F"))).toBe("F");
    expect(genderOf(entry("venusaur", "M"))).toBe("M");
  });

  it("reads the form slug where gender is spelled as a form", () => {
    expect(genderOf(entry("pyroar-female", null))).toBe("F");
    expect(genderOf(entry("oinkologne-male", null))).toBe("M");
  });

  it("says nothing for a species with no gender difference", () => {
    expect(genderOf(entry("alcremie-ruby-cream", null))).toBeNull();
  });

  it("is not fooled by a form that merely ends in those letters", () => {
    // No such slug today. Pinned so that adding one does not silently paint a
    // gender onto it - the suffix has to be its own hyphenated part.
    expect(genderOf(entry("shaymin-sky", null))).toBeNull();
    expect(genderOf(entry("female", null))).toBeNull();
  });
});

describe.each(CATALOGS)("%s", (_game, catalog) => {
  it("has a gender for every entry that spells one as a form", () => {
    const missed = catalog.entries
      .filter((e) => /-(male|female)$/.test(e.form) && genderOf(e) === null)
      .map((e) => e.form);
    expect(missed).toEqual([]);
  });

  it("marks both sexes of every species that has two entries", () => {
    // If a species contributes a male entry it must contribute a female one,
    // whichever way it spells them. A species marked on one side only would
    // read as "this one is female and that one is just a Pokemon".
    const byGender = new Map<string, Set<string>>();
    for (const e of catalog.entries) {
      const g = genderOf(e);
      if (!g) continue;
      const seen = byGender.get(e.species) ?? new Set<string>();
      seen.add(g);
      byGender.set(e.species, seen);
    }
    const lopsided = [...byGender]
      .filter(([, seen]) => seen.size !== 2)
      .map(([species]) => species);
    expect(lopsided).toEqual([]);
  });
});
