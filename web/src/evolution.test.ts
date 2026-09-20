import { describe, expect, it } from "vitest";
import {
  entryFor,
  lineOf,
  stagesOf,
  type EvoNode,
  type Evolutions,
} from "./evolution";
import { computeLayout } from "./layout";
import { defaultSettings } from "./settings";
import type { Catalog, GameId } from "./types";

import evolutionsJson from "../../data/evolutions.json";
import legendsArceus from "../../data/catalog/legends-arceus.json";
import legendsZa from "../../data/catalog/legends-za.json";
import scarletViolet from "../../data/catalog/scarlet-violet.json";
import swordShield from "../../data/catalog/sword-shield.json";

/**
 * Which edges belong to a form is settled in Python and pinned by its own
 * tests. What is checked here is the half that only exists on this side: the
 * file is read by index, and an index is exactly the kind of thing a rebuild
 * can shift without anything looking wrong until a panel shows the wrong
 * Pokemon.
 */

const data = evolutionsJson as unknown as Evolutions;

const CATALOGS: Record<GameId, Catalog> = {
  "legends-za": legendsZa as unknown as Catalog,
  "scarlet-violet": scarletViolet as unknown as Catalog,
  "sword-shield": swordShield as unknown as Catalog,
  "legends-arceus": legendsArceus as unknown as Catalog,
};

const layoutOf = (game: GameId) =>
  computeLayout(CATALOGS[game], defaultSettings());

const names = (game: GameId, form: string) =>
  lineOf(data, form, game).map((s) => [s.from.name, s.to.name]);

describe("lineOf", () => {
  it("has nothing to say about a form that is in no chain", () => {
    expect(lineOf(data, "not-a-pokemon", "scarlet-violet")).toEqual([]);
  });

  it("keeps the two Woopers apart", () => {
    expect(names("scarlet-violet", "wooper")).toEqual([["Wooper", "Quagsire"]]);
    expect(names("scarlet-violet", "wooper-paldea")).toEqual([
      ["Wooper (Paldean)", "Clodsire"],
    ]);
  });

  it("shows a whole line from anywhere in it", () => {
    const flat = names("scarlet-violet", "gallade").flat();
    expect(flat).toContain("Ralts");
    expect(flat).toContain("Gardevoir");
  });

  it("answers each game in its own terms", () => {
    const [step] = lineOf(data, "qwilfish-hisui", "legends-arceus");
    expect(step.conditions.join()).toContain("Strong Style");
    const [za] = lineOf(data, "qwilfish-hisui", "legends-za");
    expect(za.conditions.join()).not.toContain("Strong Style");
  });

  it("never returns a step with nothing to do", () => {
    for (const game of Object.keys(CATALOGS) as GameId[]) {
      for (const form of Object.keys(data.lines)) {
        for (const step of lineOf(data, form, game)) {
          expect(step.conditions.length, `${form} in ${game}`).toBeGreaterThan(0);
        }
      }
    }
  });
});

describe("stagesOf", () => {
  const staged = (game: GameId, form: string) =>
    stagesOf(lineOf(data, form, game)).map((s) => [s.stage, s.node.name]);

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
    expect(staged("legends-za", "talonflame")).toEqual(
      staged("legends-za", "fletchling"),
    );
    // Fletchling's line has no form gate anywhere in it, so it was never going
    // to catch the walk stopping short. Pichu's does.
    for (const form of ["pichu", "pikachu", "raichu", "raichu-alola"]) {
      expect(staged("legends-za", form), form).toEqual(
        staged("legends-za", "pichu"),
      );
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
    for (const game of Object.keys(CATALOGS) as GameId[]) {
      for (const form of Object.keys(data.lines)) {
        const stages = stagesOf(lineOf(data, form, game));
        if (stages.length === 0) continue;

        const ids = stages.map((s) => `${s.node.species}/${s.node.form ?? ""}`);
        expect(new Set(ids).size, `${form} in ${game}`).toBe(ids.length);

        // One first form, nothing reached before it, and no gap in between -
        // the numbers are the only thing telling the reader the order.
        expect(stages[0].stage, `${form} in ${game}`).toBe(1);
        expect(stages.filter((s) => s.stage === 1)).toHaveLength(1);
        const seen = [...new Set(stages.map((s) => s.stage))];
        expect(seen, `${form} in ${game}`).toEqual(
          seen.map((_, i) => i + 1),
        );
      }
    }
  });

  it("gives the first form no conditions and every other one some", () => {
    for (const game of Object.keys(CATALOGS) as GameId[]) {
      for (const form of Object.keys(data.lines)) {
        for (const s of stagesOf(lineOf(data, form, game))) {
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

describe("the file the panel reads", () => {
  it("points every line at edges that exist", () => {
    for (const [form, line] of Object.entries(data.lines)) {
      const chain = data.chains[line.chain];
      expect(chain, form).toBeDefined();
      for (const i of line.edges) {
        expect(chain.edges[i], `${form} edge ${i}`).toBeDefined();
      }
    }
  });

  it("reaches most of every game, not a handful of it", () => {
    // The form slug is the join between two files built by different scripts.
    // If it ever drifts the panel goes quiet rather than failing, so the floor
    // is checked: more than half of a dex evolves one way or the other.
    for (const game of Object.keys(CATALOGS) as GameId[]) {
      const forms = CATALOGS[game].entries.map((e) => e.form);
      const covered = forms.filter((f) => f in data.lines).length;
      expect(covered / forms.length, game).toBeGreaterThan(0.5);
    }
  });

  it("can always find the slot the panel is already open on", () => {
    // Every line highlights where you are, which means looking the clicked form
    // back up in the layout. A node that could not find itself would render the
    // line with nothing marked.
    for (const game of Object.keys(CATALOGS) as GameId[]) {
      const layout = layoutOf(game);
      for (const entry of layout.entries) {
        if (!(entry.form in data.lines)) continue;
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
