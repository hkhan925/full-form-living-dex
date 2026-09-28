import { describe, expect, it } from "vitest";
import type { Entry } from "./catalog";
import {
  bulbapediaUrl,
  formLabel,
  genderOf,
  labelParts,
  listNames,
  spanLabel,
  spanParts,
  spokenName,
} from "./format";
import { CATALOGS, GAME_IDS, entriesOf } from "./testCatalogs";
import type { PlacedEntry } from "./layout";

/** Only the fields the span helpers read. */
const at = (box: number, slot: number): PlacedEntry =>
  ({ box, slot, position: (box - 1) * 30 + slot }) as PlacedEntry;

describe("spanLabel", () => {
  it("names both boxes when the run crosses a boundary", () => {
    // Alcremie's Berry Sweet starts at box 8 slot 23 and ends at box 9 slot 1.
    // Formatting it from one box number produced "Box 8 · 23–1", which reads as
    // a backwards range rather than a crossing.
    expect(spanLabel(at(8, 23), at(9, 1))).toBe(
      "Box 8 · slot 23 → Box 9 · slot 1",
    );
  });

  it("names the box once when the run stays inside it", () => {
    expect(spanLabel(at(8, 14), at(8, 22))).toBe("Box 8 · slots 14–22");
  });

  it("drops the range for a single slot", () => {
    expect(spanLabel(at(8, 14), at(8, 14))).toBe("Box 8 · slot 14");
  });

  it("handles a run spanning more than two boxes", () => {
    expect(spanLabel(at(8, 14), at(10, 16))).toBe(
      "Box 8 · slot 14 → Box 10 · slot 16",
    );
  });
});

describe("spanParts", () => {
  it("leads with the box range when the run crosses boxes", () => {
    expect(spanParts(at(8, 14), at(10, 16))).toEqual({
      lead: "Boxes 8–10",
      detail: "slot 14 → slot 16",
    });
  });

  it("leads with the box when the run is inside one", () => {
    expect(spanParts(at(6, 9), at(6, 12))).toEqual({
      lead: "Box 6",
      detail: "slots 9 – 12",
    });
  });

  it("leads with the box for a single slot", () => {
    expect(spanParts(at(6, 9), at(6, 9))).toEqual({
      lead: "Box 6",
      detail: "slot 9",
    });
  });
});

describe("formLabel", () => {
  it("pulls the distinguishing part out of a form name", () => {
    expect(formLabel("Alcremie (Ruby Cream Strawberry Sweet)")).toBe(
      "Ruby Cream Strawberry Sweet",
    );
    expect(formLabel("Squawkabilly (Green Plumage)")).toBe("Green Plumage");
  });

  it("returns null when there is nothing to distinguish", () => {
    expect(formLabel("Watchog")).toBeNull();
  });

  it("ignores a parenthesis that is not a trailing form", () => {
    expect(formLabel("Nidoran (male) variant")).toBeNull();
  });
});

describe("labelParts", () => {
  it("marks a bare symbol, which is how most species spell it", () => {
    expect(labelParts("♀")).toEqual([{ text: "♀", gender: "F" }]);
    expect(labelParts("♂")).toEqual([{ text: "♂", gender: "M" }]);
  });

  it("marks the word, which is how the seven form-gendered ones spell it", () => {
    expect(labelParts("Female")).toEqual([{ text: "Female", gender: "F" }]);
    expect(labelParts("Male")).toEqual([{ text: "Male", gender: "M" }]);
  });

  it("marks only the gender half of a label carrying two facts", () => {
    expect(labelParts("Hisuian, ♀")).toEqual([
      { text: "Hisuian", gender: null },
      { text: "♀", gender: "F" },
    ]);
  });

  it("leaves a comma'd label with no gender in it alone", () => {
    // Paldean Tauros is the one form written with a bracket of its own, which
    // the pipeline rewrites into a comma. Nothing here may claim it.
    expect(labelParts("Paldean, Aqua Breed")).toEqual([
      { text: "Paldean", gender: null },
      { text: "Aqua Breed", gender: null },
    ]);
  });

  it("passes a long label through as one part", () => {
    expect(labelParts("Ruby Cream Strawberry Sweet")).toEqual([
      { text: "Ruby Cream Strawberry Sweet", gender: null },
    ]);
  });
});

describe("spokenName", () => {
  it("spells out the gender symbols in words", () => {
    expect(spokenName("Meganium (♀)")).toBe("Meganium (Female)");
    expect(spokenName("Growlithe (Hisuian, ♂)")).toBe("Growlithe (Hisuian, Male)");
  });

  it("leaves a name without them alone", () => {
    expect(spokenName("Pyroar (Female)")).toBe("Pyroar (Female)");
    expect(spokenName("Furfrou (Heart Trim)")).toBe("Furfrou (Heart Trim)");
  });
});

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

describe.each(GAME_IDS)("%s", (game) => {
  const entries = entriesOf(CATALOGS[game]);
  it("has a gender for every entry that spells one as a form", () => {
    const missed = entries
      .filter((e) => /-(male|female)$/.test(e.form) && genderOf(e) === null)
      .map((e) => e.form);
    expect(missed).toEqual([]);
  });

  it("marks both sexes of every species that has two entries", () => {
    // If a species contributes a male entry it must contribute a female one,
    // whichever way it spells them. A species marked on one side only would
    // read as "this one is female and that one is just a Pokemon".
    const byGender = new Map<string, Set<string>>();
    for (const e of entries) {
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

const wiki = "https://bulbapedia.bulbagarden.net/wiki";

describe("the Bulbapedia URL of a species", () => {
  it("names the page and says it is a species", () => {
    expect(bulbapediaUrl("Pikachu")).toBe(`${wiki}/Pikachu_(Pok%C3%A9mon)`);
  });

  it("joins a multi-word name with underscores", () => {
    expect(bulbapediaUrl("Great Tusk")).toBe(`${wiki}/Great_Tusk_(Pok%C3%A9mon)`);
  });

  it("straightens the apostrophe, which is the one Bulbapedia files under", () => {
    expect(bulbapediaUrl("Farfetch’d")).toBe(
      `${wiki}/Farfetch'd_(Pok%C3%A9mon)`,
    );
  });

  it("escapes what a URL cannot carry literally", () => {
    expect(bulbapediaUrl("Nidoran♀")).toBe(
      `${wiki}/Nidoran%E2%99%80_(Pok%C3%A9mon)`,
    );
    expect(bulbapediaUrl("Flabébé")).toBe(
      `${wiki}/Flab%C3%A9b%C3%A9_(Pok%C3%A9mon)`,
    );
    expect(bulbapediaUrl("Type: Null")).toBe(`${wiki}/Type%3A_Null_(Pok%C3%A9mon)`);
  });
});

describe("listNames", () => {
  it("joins with commas and a final and", () => {
    expect(listNames(["Zygarde"])).toBe("Zygarde");
    expect(listNames(["Zygarde", "Hoopa"])).toBe("Zygarde and Hoopa");
    expect(listNames(["Zygarde", "Genesect", "Hoopa"], 2)).toBe(
      "Zygarde, Genesect, Hoopa and 2 others",
    );
  });
});
