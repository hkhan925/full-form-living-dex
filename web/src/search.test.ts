import { describe, expect, it } from "vitest";
import type { GameId } from "./catalog";
import { computeLayout, defaultSettings } from "./layout";
import { distance, fold, search, searchElsewhere } from "./search";
import { CATALOGS, GAME_IDS } from "./testCatalogs";

describe("folding a name down to what can be typed", () => {
  it("drops accents", () => {
    expect(fold("Flabébé")).toBe("flabebe");
  });

  it("closes an apostrophe up rather than splitting the word", () => {
    // Both kinds: the straight one someone types, and the typographic one the
    // name is actually spelt with.
    expect(fold("Farfetch’d")).toBe("farfetchd");
    expect(fold("Farfetch'd")).toBe("farfetchd");
  });

  it("turns everything else it cannot type into a space", () => {
    expect(fold("Mr. Mime")).toBe("mr mime");
    expect(fold("Type: Null")).toBe("type null");
    expect(fold("mr-mime")).toBe("mr mime");
  });

  it("leaves an ordinary name alone but for its case", () => {
    expect(fold("Wo-Chien")).toBe("wo chien");
    expect(fold("Great Tusk")).toBe("great tusk");
  });

  it("drops a gender symbol entirely, which is why the slug still matters", () => {
    // "nidoran f" can only reach this species through the slug "nidoran-f".
    expect(fold("Nidoran♀")).toBe("nidoran");
    expect(fold("nidoran-f")).toBe("nidoran f");
  });
});

const za = computeLayout(CATALOGS["legends-za"], defaultSettings());
const found = (query: string) => search(za, query)!.groups.map((g) => g.displaySpecies);

describe("counting the edits between two names", () => {
  it("counts a missing, extra, changed or swapped letter as one", () => {
    expect(distance("charzard", "charizard", 2)).toBe(1);
    expect(distance("pikachuu", "pikachu", 2)).toBe(1);
    expect(distance("pikbchu", "pikachu", 2)).toBe(1);
    expect(distance("evee", "eevee", 2)).toBe(1);
    expect(distance("gegnar", "gengar", 2)).toBe(1);
  });

  it("stops counting past the limit", () => {
    expect(distance("abra", "charizard", 2)).toBe(3);
    expect(distance("zzzzzzzz", "charizard", 2)).toBe(3);
  });
});

describe("forgiving a typo", () => {
  it("finds the species one or two edits away", () => {
    expect(found("charzard")).toEqual(["Charizard"]);
    expect(found("pkachu")).toEqual(["Pikachu"]);
  });

  it("forgives nothing in a short query, where one edit reaches too many names", () => {
    expect(found("mwe")).toEqual([]);
  });

  it("only steps in when nothing matches as typed", () => {
    // "eevee" is one edit from nothing else, but "pichu" is a substring match
    // and must not also bring in Pikachu.
    expect(found("pichu")).toEqual(["Pichu"]);
  });

  it("does not reach a species two edits off in a short name", () => {
    expect(found("gngr")).toEqual([]);
  });
});

describe("looking in the other games", () => {
  const others = GAME_IDS.filter((g) => g !== "legends-za").map((g) => CATALOGS[g]);

  it("names every game that has it, and the box it opens on there", () => {
    const hits = searchElsewhere("sprigatito", others, () => defaultSettings());
    expect(hits.map((h) => [h.game, h.box])).toEqual([
      ["scarlet-violet", 1],
      ["home", 42],
    ]);
  });

  it("uses each game's own settings", () => {
    const fewer = (game: GameId) => ({
      ...defaultSettings(),
      gender_differences: game !== "home",
    });
    const [, home] = searchElsewhere("sprigatito", others, fewer);
    expect(home.box).toBeLessThan(42);
  });
});
