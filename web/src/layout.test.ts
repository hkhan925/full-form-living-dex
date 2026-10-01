import { describe, expect, it } from "vitest";
import type { GameId } from "./catalog";
import {
  boxLabel,
  boxOf,
  computeLayout,
  defaultSettings,
  gridCoords,
  isDefault,
  type Layout,
  type Settings,
  slotOf,
} from "./layout";
import { optionsFor } from "./options";
import { search } from "./search";
import { CATALOGS, GAME_IDS } from "./testCatalogs";

const layout = (game: GameId, overrides: Partial<Settings> = {}) =>
  computeLayout(CATALOGS[game], { ...defaultSettings(), ...overrides });

const section = (l: Layout, dex: string) => l.sections.find((s) => s.dex === dex)!;
const at = (l: Layout, position: number) => l.entries.find((e) => e.position === position)!;
const count = (l: Layout, species: string) => l.entries.filter((e) => e.species === species).length;
const hits = (l: Layout, query: string) =>
  search(l, query)!.groups.reduce((n, g) => n + g.entries.length, 0);

/**
 * Checked slot by slot against a completed Legends Z-A dex in Pokémon HOME. A
 * failure means the rules drifted from a real box, not that a number is stale.
 * Totals alone are not enough: two opposite miscounts once cancelled out.
 */
describe("Legends Z-A, as verified", () => {
  const za = layout("legends-za");

  it("fills Lumiose to box 10 slot 29 and Hyperspace from box 11 to box 16 slot 13", () => {
    const lumiose = section(za, "lumiose-city");
    const hyperspace = section(za, "hyperspace");
    expect([lumiose.entries, lumiose.end_box, lumiose.end_slot]).toEqual([299, 10, 29]);
    expect([hyperspace.entries, hyperspace.start_box, hyperspace.start_slot]).toEqual([163, 11, 1]);
    expect([hyperspace.end_box, hyperspace.end_slot]).toEqual([16, 13]);
  });

  it("puts the landmarks where the boxes have them", () => {
    const furfrou = za.entries.filter((e) => e.species === "furfrou");
    expect(furfrou.map((e) => [e.box, e.slot])).toEqual(
      Array.from({ length: 10 }, (_, i) => [7, 20 + i]),
    );
    expect([at(za, 191).species, at(za, 191).gender, at(za, 191).box, at(za, 191).slot]).toEqual([
      "venusaur",
      "F",
      7,
      11,
    ]);
    expect(at(za, 199).form).toBe("stunfisk-galar");
    expect(at(za, 210).species).toBe("inkay");
    expect([73, 74, 75].map((p) => [at(za, p).species, at(za, p).gender])).toEqual([
      ["pichu", null],
      ["pikachu", "M"],
      ["pikachu", "F"],
    ]);
  });

  it("gives each legendary one slot", () => {
    for (const species of ["zygarde", "genesect", "hoopa", "magearna", "xerneas", "mewtwo"]) {
      expect(count(za, species), species).toBe(1);
    }
  });

  it("parks Eternal Flower Floette after Mewtwo, or leaves it out when off", () => {
    const lumiose = za.entries.filter((e) => e.dex === "lumiose-city");
    expect(lumiose.slice(-2).map((e) => e.form)).toEqual(["mewtwo", "floette-eternal"]);
    expect([lumiose[298].box, lumiose[298].slot]).toEqual([10, 29]);
    expect(count(za, "floette")).toBe(6);
    const without = layout("legends-za", { appendix: false });
    expect(section(without, "lumiose-city").entries).toBe(298);
    expect(section(without, "hyperspace").start_box).toBe(11);
  });

  it("finds names typed without accents or punctuation", () => {
    expect(hits(za, "flabebe")).toBe(5);
    expect(hits(za, "farfetchd")).toBe(2);
    expect(hits(za, "mr mime")).toBe(2);
    expect([hits(za, "zubat"), hits(za, "golbat"), hits(za, "crobat")]).toEqual([2, 2, 1]);
  });
});

describe("settings", () => {
  it("default to these totals", () => {
    expect(GAME_IDS.map((g) => [g, layout(g).entries.length])).toEqual([
      ["legends-za", 462],
      ["scarlet-violet", 1178],
      ["sword-shield", 1030],
      ["legends-arceus", 344],
      ["brilliant-diamond-shining-pearl", 240],
      ["lets-go", 194],
      ["ultra-sun-ultra-moon", 496],
      ["sun-moon", 363],
      ["omega-ruby-alpha-sapphire", 253],
      ["x-y", 579],
      ["black-2-white-2", 334],
      ["black-white", 166],
      ["heartgold-soulsilver", 331],
      ["platinum", 313],
      ["diamond-pearl", 238],
      ["emerald", 202],
      ["firered-leafgreen", 151],
      ["ruby-sapphire", 202],
      ["gold-silver-crystal", 276],
      ["red-blue-yellow", 151],
      ["home", 1366],
    ]);
  });

  it("put HOME's whole National dex in one run, with nothing to swap", () => {
    const home = layout("home");
    expect(home.sections.map((s) => s.label)).toEqual(["National"]);
    expect(new Set(home.entries.map((e) => e.species)).size).toBe(1025);
    expect(home.entries.at(-1)).toMatchObject({ species: "pecharunt", box: 46 });
    // Pikachu's caps were only ever event gifts, so they wait for the setting.
    const pikachu = (s: Partial<Settings>) =>
      layout("home", s).entries.filter((e) => e.species === "pikachu").length;
    expect([pikachu({}), pikachu({ gifts: true })]).toEqual([2, 10]);
    expect(optionsFor(CATALOGS.home, defaultSettings()).gifts).toEqual({
      slots: 8,
      species: ["Pikachu"],
    });
    expect(optionsFor(CATALOGS.home, defaultSettings()).national.species).toBe(0);
  });

  it("collapse DLC repeats to one slot per species per game", () => {
    expect(layout("scarlet-violet", { dlc_repeats: false }).entries.length).toBe(913);
    expect(layout("sword-shield", { dlc_repeats: false }).entries.length).toBe(754);
  });

  it("swap the Sinnoh dex for the whole National dex", () => {
    const national = layout("brilliant-diamond-shining-pearl", { national_dex: true });
    expect(national.sections.map((s) => s.label)).toEqual(["National"]);
    expect(national.entries.length).toBe(627);
    expect(new Set(national.entries.map((e) => e.species)).size).toBe(493);
    expect(national.entries[0]).toMatchObject({ species: "bulbasaur", box: 1, slot: 1 });
    expect(layout("brilliant-diamond-shining-pearl").sections.map((s) => s.label)).toEqual([
      "Sinnoh",
    ]);
  });

  it("stop the Generation III National dex at Deoxys, with no gender differences", () => {
    for (const [game, regional] of [
      ["firered-leafgreen", "Kanto"],
      ["ruby-sapphire", "Hoenn"],
    ] as const) {
      const national = layout(game, { national_dex: true });
      expect(national.entries.length).toBe(413);
      expect(new Set(national.entries.map((e) => e.species)).size).toBe(386);
      expect(national.entries.some((e) => e.gender)).toBe(false);
      expect(layout(game).sections.map((s) => s.label)).toEqual([regional]);
    }
    // The cartridge sets Deoxys's form: Normal in Ruby/Sapphire, Attack in FireRed, Defense in LeafGreen.
    expect(layout("ruby-sapphire").entries.at(-1)?.form).toBe("deoxys-normal");
    expect(
      layout("firered-leafgreen", { national_dex: true, legendary_forms: "all" })
        .entries.filter((e) => e.species === "deoxys")
        .map((e) => e.form),
    ).toEqual(["deoxys-attack", "deoxys-defense"]);
  });

  it("stop each older National dex at its own last species", () => {
    const last = {
      "ultra-sun-ultra-moon": [807, "zeraora"],
      "sun-moon": [802, "marshadow"],
      "omega-ruby-alpha-sapphire": [721, "volcanion"],
      "x-y": [721, "volcanion"],
      "black-2-white-2": [649, "genesect"],
      "black-white": [649, "genesect"],
      "heartgold-soulsilver": [493, "arceus"],
      platinum: [493, "arceus"],
      "diamond-pearl": [493, "arceus"],
      emerald: [386, "deoxys"],
      "gold-silver-crystal": [251, "celebi"],
    } as const;
    for (const [game, [species, final]] of Object.entries(last)) {
      const national = layout(game as GameId, { national_dex: true });
      expect(national.sections.map((s) => s.label)).toEqual(["National"]);
      expect(new Set(national.entries.map((e) => e.species)).size).toBe(species);
      expect(national.entries.at(-1)?.species).toBe(final);
    }
    expect(layout("x-y").sections.map((s) => s.label)).toEqual([
      "Central Kalos",
      "Coastal Kalos",
      "Mountain Kalos",
    ]);
  });

  it("give Generations I and II 20-slot boxes and no gender differences", () => {
    for (const game of ["red-blue-yellow", "gold-silver-crystal"] as const) {
      const l = layout(game);
      expect(l.box_size).toBe(20);
      expect(l.entries.some((e) => e.gender)).toBe(false);
    }
    expect(layout("red-blue-yellow").entries.at(-1)).toMatchObject({
      species: "mew",
      box: 8,
      slot: 11,
    });
    // Unown's ! and ? came in Generation III; the National dex fills 14 boxes of the 14.
    const gsc = layout("gold-silver-crystal", { national_dex: true });
    expect(count(gsc, "unown")).toBe(26);
    expect(gsc.boxes).toBe(14);
    expect(layout("legends-za").box_size).toBe(30);
  });

  it("hold the forms each older game has, and only those", () => {
    const forms = (game: GameId, species: string, s: Partial<Settings> = {}) =>
      layout(game, { national_dex: true, legendary_forms: "all", gifts: true, ...s })
        .entries.filter((e) => e.species === species)
        .map((e) => e.form);
    expect(forms("emerald", "deoxys")).toEqual(["deoxys-speed"]);
    expect(forms("diamond-pearl", "rotom")).toEqual(["rotom"]);
    expect(forms("platinum", "rotom")).toHaveLength(6);
    expect(forms("diamond-pearl", "arceus")).toHaveLength(17);
    expect(forms("x-y", "arceus")).toContain("arceus-fairy");
    expect(forms("black-white", "kyurem")).toEqual(["kyurem"]);
    expect(forms("black-2-white-2", "kyurem")).toEqual(["kyurem", "kyurem-black", "kyurem-white"]);
    expect(forms("x-y", "hoopa")).toEqual(["hoopa"]);
    expect(forms("sun-moon", "lycanroc")).toEqual(["lycanroc-midday", "lycanroc-midnight"]);
    expect(forms("ultra-sun-ultra-moon", "necrozma")).toEqual([
      "necrozma",
      "necrozma-dusk",
      "necrozma-dawn",
    ]);
    expect(forms("omega-ruby-alpha-sapphire", "pikachu")).toContain("pikachu-cosplay");
    expect(forms("x-y", "pikachu")).not.toContain("pikachu-cosplay");
    // Spiky-eared Pichu came only through an event, so it waits for the setting.
    expect(forms("heartgold-soulsilver", "pichu")).toEqual(["pichu", "pichu-spiky-eared"]);
    expect(forms("heartgold-soulsilver", "pichu", { gifts: false })).toEqual(["pichu"]);
    expect(forms("black-white", "pichu")).toEqual(["pichu"]);
  });

  it("dial the large form sets down", () => {
    expect(count(layout("sword-shield", { reduce: { alcremie: "reduced" } }), "alcremie")).toBe(9);
    expect(count(layout("sword-shield", { reduce: { alcremie: "one" } }), "alcremie")).toBe(1);
    expect(count(layout("legends-arceus", { reduce: { unown: "one" } }), "unown")).toBe(1);
    expect(count(layout("scarlet-violet", { reduce: { vivillon: "one" } }), "vivillon")).toBe(1);
  });

  it("open every legendary form on request", () => {
    expect(count(layout("scarlet-violet"), "ogerpon")).toBe(1);
    expect(count(layout("scarlet-violet", { legendary_forms: "all" }), "ogerpon")).toBe(4);
    expect(count(layout("sword-shield", { legendary_forms: "all" }), "urshifu")).toBe(2);
  });

  it("leave out forms the game can't get on its own", () => {
    const sv = layout("scarlet-violet", { outside_help: false });
    expect(sv.entries.length).toBe(1133);
    expect(sv.entries.filter((e) => e.species === "growlithe").map((e) => e.form)).toEqual([
      "growlithe",
      "growlithe-hisui",
      "growlithe",
      "growlithe-hisui",
    ]);
    expect(sv.entries.some((e) => e.form === "sneasel-hisui")).toBe(false);
    expect(sv.entries.filter((e) => e.species === "vivillon").map((e) => e.form)).toEqual([
      "vivillon-fancy",
    ]);
    expect(layout("sword-shield", { outside_help: false }).entries.length).toBe(1027);
  });

  it("add the evolutions no dex numbers after their family", () => {
    const sv = layout("scarlet-violet", { undexed: true });
    const paldea = sv.entries.filter((e) => e.dex === "paldea").map((e) => e.species);
    expect(paldea[paldea.indexOf("sneasler") - 1]).toBe("weavile");
    expect(paldea[paldea.indexOf("perrserker") - 1]).toBe("persian");
    expect(paldea[paldea.indexOf("wyrdeer") - 1]).toBe("stantler");
    expect(sv.entries.length).toBe(1183);
    expect(
      layout("scarlet-violet", { undexed: true, outside_help: false })
        .entries.filter((e) => e.undexed)
        .map((e) => e.species),
    ).toEqual(["perrserker"]);
  });

  it("add the legendaries no dex places after the last numbered slot", () => {
    const base = layout("scarlet-violet");
    const sv = layout("scarlet-violet", { undexed_legendaries: true });
    const late = sv.entries.filter((e) => e.undexed_legendary);
    expect(late.length).toBe(69);
    expect(sv.entries.slice(0, base.entries.length)).toEqual(base.entries);
    expect(late[0]).toMatchObject({
      dex: "blueberry",
      species: "articuno",
      dex_no: null,
      position: base.entries.at(-1)!.position + 1,
    });
    expect(sv.entries.at(-1)!.species).toBe("enamorus");
    // Snacksworth's legendaries and Kubfu are the game's own; the rest come through HOME.
    const own = layout("scarlet-violet", { undexed_legendaries: true, outside_help: false });
    expect(own.entries.filter((e) => e.undexed_legendary).length).toBe(27);
    expect(own.entries.some((e) => e.form === "articuno-galar")).toBe(false);
    const options = (s: Partial<Settings>) =>
      optionsFor(CATALOGS["scarlet-violet"], { ...defaultSettings(), ...s });
    expect(options({}).undexedLegendaries.slots).toBe(69);
    expect(options({ outside_help: false }).undexedLegendaries.slots).toBe(27);
    // Arceus's plates wait for both legendary toggles.
    expect(options({}).legendary.species).not.toContain("Arceus");
    expect(options({ undexed_legendaries: true }).legendary.species).toContain("Arceus");
  });

  it("drop the female slots when gender differences are off", () => {
    const l = layout("legends-za", { gender_differences: false });
    expect(l.entries.filter((e) => e.gender === "F")).toEqual([]);
    expect(count(l, "pikachu")).toBe(1);
  });

  it("count as default when every reduce level is 'all'", () => {
    expect(isDefault(defaultSettings())).toBe(true);
    expect(isDefault({ ...defaultSettings(), reduce: { alcremie: "all" } })).toBe(true);
    expect(isDefault({ ...defaultSettings(), reduce: { alcremie: "one" } })).toBe(false);
  });
});

const VARIANTS: Partial<Settings>[] = [
  {},
  { appendix: false },
  { legendary_forms: "all" },
  { gender_differences: false },
  { dlc_repeats: false },
  { reduce: { alcremie: "one", unown: "one", vivillon: "one" } },
  { appendix: true, legendary_forms: "all" },
  { outside_help: false },
  { undexed: true },
  { gifts: true },
  { undexed_legendaries: true },
  { undexed_legendaries: true, legendary_forms: "all", outside_help: false },
];

describe.each(GAME_IDS)("%s under every setting", (game) => {
  it.each(VARIANTS.map((v) => [JSON.stringify(v), v]))("%s keeps the box invariants", (_, v) => {
    const l = layout(game, v as Partial<Settings>);
    for (const s of l.sections) {
      const run = l.entries.filter((e) => e.dex === s.dex);
      expect(s.start_slot).toBe(1);
      expect(run.map((e) => e.position)).toEqual(
        Array.from({ length: run.length }, (_, i) => s.start_position + i),
      );
      const numbered = run
        .filter((e) => !e.appendix && !e.undexed && !e.undexed_legendary)
        .map((e) => e.dex_no!);
      expect(numbered).toEqual([...numbered].sort((a, b) => a - b));
    }
    for (const e of l.entries)
      expect([e.box, e.slot]).toEqual([
        boxOf(e.position, l.box_size),
        slotOf(e.position, l.box_size),
      ]);
    expect(new Set(l.entries.map((e) => e.id)).size).toBe(l.entries.length);
  });
});

describe("box arithmetic", () => {
  it("maps positions to boxes and slots", () => {
    expect([1, 30, 31, 219].map((p) => [boxOf(p), slotOf(p)])).toEqual([
      [1, 1],
      [1, 30],
      [2, 1],
      [8, 9],
    ]);
  });

  it("draws a slot 6 to a row", () => {
    expect(gridCoords(7)).toEqual({ row: 2, col: 1 });
    expect(gridCoords(30)).toEqual({ row: 5, col: 6 });
  });
});

describe("box labels", () => {
  const labels = (l: Layout, boxes: number[]) => boxes.map((b) => boxLabel(l, b));

  it("name the dex and the numbers each box holds", () => {
    expect(labels(layout("legends-za"), [1, 10, 11])).toEqual([
      "Lumiose 001–027",
      // Eternal Flower Floette sits after Mewtwo but is #039; it doesn't widen the box.
      "Lumiose 205–232",
      "Hyperspace 001–022",
    ]);
    expect(labels(layout("home"), [46])).toEqual(["National 1012–1025"]);
  });

  it("follow the settings", () => {
    const za = layout("legends-za", { gender_differences: false });
    expect(labels(za, [1, 10])).toEqual(["Lumiose 001–028", "Lumiose 232"]);
  });

  it("leave a box past the end unnamed", () => {
    expect(boxLabel(layout("legends-za"), 99)).toBeUndefined();
  });
});
