import { describe, expect, it } from "vitest";
import type { GameId } from "./catalog";
import { type Evolutions, type EvoNode, entryFor, lineOf, pictureFor, stagesOf } from "./evolution";
import { computeLayout, defaultSettings } from "./layout";
import { CATALOGS, entriesOf, GAME_IDS } from "./testCatalogs";

const files = import.meta.glob<Evolutions>("../../data/evolutions/*.json", {
  eager: true,
  import: "default",
});
const evolutionsOf = (game: GameId) => files[`../../data/evolutions/${game}.json`];
const lineIn = (game: GameId, form: string) => lineOf(evolutionsOf(game), form);

const layoutOf = (game: GameId) => computeLayout(CATALOGS[game], defaultSettings());

const names = (game: GameId, form: string) =>
  lineIn(game, form).map((s) => [s.from.name, s.to.name]);

describe("lineOf", () => {
  it("has nothing to say about a form that is in no chain", () => {
    expect(lineIn("scarlet-violet", "not-a-pokemon")).toEqual([]);
  });

  it("keeps the two Woopers apart", () => {
    expect(names("scarlet-violet", "wooper")).toEqual([["Wooper", "Quagsire"]]);
    expect(names("scarlet-violet", "wooper-paldea")).toEqual([["Wooper (Paldean)", "Clodsire"]]);
  });

  it("shows a whole line from anywhere in it", () => {
    const flat = names("scarlet-violet", "gallade").flat();
    expect(flat).toContain("Ralts");
    expect(flat).toContain("Gardevoir");
  });

  it("answers each game in its own terms", () => {
    const [step] = lineIn("legends-arceus", "qwilfish-hisui");
    expect(step.conditions.join()).toContain("Strong Style");
    const [za] = lineIn("legends-za", "qwilfish-hisui");
    expect(za.conditions.join()).not.toContain("Strong Style");
  });

  it("never returns a step with nothing to do", () => {
    for (const game of GAME_IDS) {
      for (const form of Object.keys(evolutionsOf(game).lines)) {
        for (const step of lineIn(game, form)) {
          expect(step.conditions.length, `${form} in ${game}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("stagesOf", () => {
  const staged = (game: GameId, form: string) =>
    stagesOf(lineIn(game, form)).map((s) => [s.stage, s.node.name]);

  it("has nothing for a form with no line", () => {
    expect(stagesOf([])).toEqual([]);
  });

  it("numbers a straight line once through", () => {
    expect(staged("legends-za", "fletchinder")).toEqual([
      [1, "Fletchling"],
      [2, "Fletchinder"],
      [3, "Talonflame"],
    ]);
  });

  it("reads the same from any point in the line", () => {
    expect(staged("legends-za", "talonflame")).toEqual(staged("legends-za", "fletchling"));
    // Fletchling's line has no form gate anywhere in it, so it was never going
    // to catch the walk stopping short. Pichu's does.
    for (const form of ["pichu", "pikachu", "raichu", "raichu-alola"]) {
      expect(staged("legends-za", form), form).toEqual(staged("legends-za", "pichu"));
    }
  });

  it("gives a branch one number and both outcomes", () => {
    expect(staged("scarlet-violet", "gallade")).toEqual([
      [1, "Ralts"],
      [2, "Kirlia"],
      [3, "Gardevoir"],
      [3, "Gallade"],
    ]);
  });

  it("names Pikachu once, though upstream spells it two ways", () => {
    // Pichu's step produces an ungated Pikachu and Raichu's steps gate to the
    // form `pikachu`. Folding those together is what keeps this line one tree
    // with one first form, and what lets Pichu reach Raichu at all.
    const names = staged("legends-za", "pichu").map(([, name]) => name);
    expect(names.filter((n) => n === "Pikachu")).toHaveLength(1);
    expect(staged("legends-za", "pichu")).toEqual([
      [1, "Pichu"],
      [2, "Pikachu"],
      [3, "Raichu"],
      [3, "Raichu (Alolan)"],
    ]);
  });

  it("puts every Pokemon of every line in exactly once", () => {
    for (const game of GAME_IDS) {
      for (const form of Object.keys(evolutionsOf(game).lines)) {
        const stages = stagesOf(lineIn(game, form));
        if (stages.length === 0) continue;

        const ids = stages.map((s) => `${s.node.species}/${s.node.form ?? ""}`);
        expect(new Set(ids).size, `${form} in ${game}`).toBe(ids.length);

        // One first form, nothing reached before it, and no gap in between -
        // the numbers are the only thing telling the reader the order.
        expect(stages[0].stage, `${form} in ${game}`).toBe(1);
        expect(stages.filter((s) => s.stage === 1)).toHaveLength(1);
        const seen = [...new Set(stages.map((s) => s.stage))];
        expect(seen, `${form} in ${game}`).toEqual(seen.map((_, i) => i + 1));
      }
    }
  });

  it("gives the first form no conditions and every other one some", () => {
    for (const game of GAME_IDS) {
      for (const form of Object.keys(evolutionsOf(game).lines)) {
        for (const s of stagesOf(lineIn(game, form))) {
          const where = `${form} in ${game}: ${s.node.name}`;
          if (s.stage === 1) expect(s.conditions, where).toEqual([]);
          else expect(s.conditions.length, where).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("entryFor", () => {
  const layout = layoutOf("scarlet-violet");

  it("matches a node that names a form on that form", () => {
    const node: EvoNode = {
      species: "wooper",
      form: "wooper-paldea",
      name: "Wooper (Paldean)",
    };
    expect(entryFor(layout, node)?.form).toBe("wooper-paldea");
  });

  it("matches a node with no form on the species", () => {
    const node: EvoNode = { species: "quagsire", form: null, name: "Quagsire" };
    expect(entryFor(layout, node)?.species).toBe("quagsire");
  });

  it("finds nothing for an evolution outside this game", () => {
    const node: EvoNode = { species: "kubfu", form: null, name: "Kubfu" };
    expect(entryFor(layout, node)).toBeNull();
  });
});

describe("pictureFor", () => {
  it("pictures an evolution a setting leaves out of the boxes", () => {
    // Sneasler is unnumbered in Paldea, so it has no slot until that setting is on.
    const node: EvoNode = { species: "sneasler", form: null, name: "Sneasler" };
    expect(entryFor(layoutOf("scarlet-violet"), node)).toBeNull();
    expect(pictureFor(CATALOGS["scarlet-violet"], node)?.sprite).toMatch(/\.webp$/);
  });

  it("finds nothing for an evolution outside this game", () => {
    const node: EvoNode = { species: "kubfu", form: null, name: "Kubfu" };
    expect(pictureFor(CATALOGS["legends-za"], node)).toBeNull();
  });
});

describe("the file the panel reads", () => {
  it("points every line at edges that exist", () => {
    for (const game of GAME_IDS) {
      const data = evolutionsOf(game);
      for (const [form, line] of Object.entries(data.lines)) {
        const chain = data.chains[line.chain];
        expect(chain, `${form} in ${game}`).toBeDefined();
        for (const i of line.edges) {
          expect(chain.edges[i], `${form} edge ${i} in ${game}`).toBeDefined();
        }
      }
    }
  });

  it("reaches most of every game, not a handful of it", () => {
    // The form slug is the join between two files built by different scripts.
    // If it ever drifts the panel goes quiet rather than failing, so the floor
    // is checked: more than half of a dex evolves one way or the other.
    for (const game of GAME_IDS) {
      const forms = entriesOf(CATALOGS[game]).map((e) => e.form);
      const covered = forms.filter((f) => f in evolutionsOf(game).lines).length;
      expect(covered / forms.length, game).toBeGreaterThan(0.5);
    }
  });

  it("can always find the slot the panel is already open on", () => {
    // Every line highlights where you are, which means looking the clicked form
    // back up in the layout. A node that could not find itself would render the
    // line with nothing marked.
    for (const game of GAME_IDS) {
      const layout = layoutOf(game);
      for (const entry of layout.entries) {
        if (!(entry.form in evolutionsOf(game).lines)) continue;
        const found = entryFor(layout, {
          species: entry.species,
          form: entry.form,
          name: entry.display_name,
        });
        expect(found, `${entry.form} in ${game}`).not.toBeNull();
      }
    }
  });
});
