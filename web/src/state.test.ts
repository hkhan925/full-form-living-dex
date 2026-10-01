import { describe, expect, it } from "vitest";
import { computeLayout, defaultSettings } from "./layout";
import { type Action, type AppState, initialState, reduce } from "./state";
import { CATALOGS } from "./testCatalogs";

const catalog = CATALOGS["legends-za"];
const layout = computeLayout(catalog, defaultSettings());
const entry = layout.entries[40];

const run = (...actions: Action[]): AppState =>
  actions.reduce(reduce, reduce(initialState(), { type: "catalogLoaded", catalog }));

describe("paging", () => {
  it("names the box and its dex", () => {
    const state = run({ type: "goToBox", box: 2, layout });
    expect(state.box).toBe(2);
    expect(state.spoken).toMatch(/^Box 2, /);
  });

  it("stays inside the dex", () => {
    expect(run({ type: "stepBox", delta: -1, layout }).box).toBe(1);
    const last = run({ type: "goToBox", box: layout.boxes, layout });
    expect(reduce(last, { type: "stepBox", delta: 1, layout }).box).toBe(layout.boxes);
  });

  it("lets go of the tapped slot, even where it cannot move", () => {
    const state = run({ type: "tapSlot", entry }, { type: "stepBox", delta: -1, layout });
    expect(state.focused).toBeNull();
  });

  it("is pulled back when settings shrink the dex", () => {
    const state = run({ type: "goToBox", box: 9, layout }, { type: "fitBoxes", boxes: 4 });
    expect(state.box).toBe(4);
  });
});

describe("a search", () => {
  it("sleeps when a slot is tapped, keeping its text", () => {
    const state = run({ type: "type", query: "furfrou" }, { type: "tapSlot", entry });
    expect(state).toMatchObject({ query: "furfrou", awake: false, focused: entry });
    expect(state.scrollTo).toBe("panel");
  });

  it("stays awake when the tapped slot is empty", () => {
    const state = run({ type: "type", query: "furfrou" }, { type: "tapSlot", entry: null });
    expect(state.awake).toBe(true);
  });

  it("lets go of the tapped slot when it wakes with text", () => {
    const state = run(
      { type: "type", query: "furfrou" },
      { type: "tapSlot", entry },
      { type: "wakeSearch" },
    );
    expect(state).toMatchObject({ awake: true, focused: null });
  });

  it("keeps the tapped slot when it wakes empty", () => {
    const state = run({ type: "tapSlot", entry }, { type: "wakeSearch" });
    expect(state.focused).toBe(entry);
  });

  it("sleeps on Escape and wakes when cleared", () => {
    const asleep = run({ type: "type", query: "furfrou" }, { type: "sleepSearch" });
    expect(asleep).toMatchObject({ query: "furfrou", awake: false });
    expect(reduce(asleep, { type: "clearSearch" })).toMatchObject({ query: "", awake: true });
  });
});

describe("picking a game", () => {
  it("closes the sheet and wakes the search", () => {
    const state = run(
      { type: "type", query: "furfrou" },
      { type: "sleepSearch" },
      { type: "openGames" },
      { type: "pickGame", game: "home" },
    );
    expect(state).toMatchObject({ game: "home", dialog: null, awake: true });
  });

  it("starts the new game at box 1 once it loads", () => {
    const state = run({ type: "goToBox", box: 5, layout }, { type: "tapSlot", entry });
    const loaded = reduce(state, { type: "catalogLoaded", catalog: CATALOGS.home });
    expect(loaded).toMatchObject({ box: 1, focused: null });
  });
});

describe("switching to a game where a search found it", () => {
  it("keeps the search and scrolls back to the box", () => {
    const state = run({ type: "type", query: "sprigatito" }, { type: "searchIn", game: "home" });
    expect(state).toMatchObject({
      game: "home",
      query: "sprigatito",
      awake: true,
      scrollTo: "stage",
    });
  });
});

describe("the panel", () => {
  it("goes to a form and scrolls back to the box", () => {
    const state = run({ type: "selectEntry", entry, layout });
    expect(state).toMatchObject({ box: entry.box, focused: entry, scrollTo: "stage" });
  });

  it("goes to a box and lets go of the slot", () => {
    const state = run({ type: "tapSlot", entry }, { type: "selectBox", box: 3, layout });
    expect(state).toMatchObject({ box: 3, focused: null, scrollTo: "stage" });
  });
});

describe("the arrow keys in the box", () => {
  const move = (state: AppState, dx: number, dy: number) =>
    reduce(state, { type: "moveCursor", dx, dy, layout });

  it("move between slots and stop at the top and bottom", () => {
    const start = run({ type: "pointAt", slot: 8 });
    expect(move(start, 1, 0).cursor).toBe(9);
    expect(move(start, 0, 1).cursor).toBe(14);
    expect(move(move(start, 0, -1), 0, -1).cursor).toBe(2);
    expect(move(run({ type: "pointAt", slot: 27 }), 0, 1).cursor).toBe(27);
  });

  it("carry into the next box on the same row, letting go of the slot", () => {
    const state = run({ type: "tapSlot", entry }, { type: "pointAt", slot: 12 });
    const next = move(state, 1, 0);
    expect(next).toMatchObject({ box: 2, cursor: 7, focused: null });
    expect(next.spoken).toMatch(/^Box 2, /);
    expect(move(next, -1, 0)).toMatchObject({ box: 1, cursor: 12 });
  });

  it("stay inside the dex", () => {
    expect(move(run({ type: "pointAt", slot: 13 }), -1, 0)).toMatchObject({ box: 1, cursor: 13 });
  });

  it("keep to the short last row of a 20-slot box", () => {
    const gen1 = computeLayout(CATALOGS["red-blue-yellow"], defaultSettings());
    const step = (state: AppState, dx: number, dy: number) =>
      reduce(state, { type: "moveCursor", dx, dy, layout: gen1 });
    expect(step(run({ type: "pointAt", slot: 14 }), 0, 1).cursor).toBe(20);
    expect(step(run({ type: "pointAt", slot: 15 }), 0, 1).cursor).toBe(15);
    expect(step(run({ type: "pointAt", slot: 20 }), 1, 0)).toMatchObject({ box: 2, cursor: 19 });
  });

  it("start from the slot tapped or picked", () => {
    expect(run({ type: "tapSlot", entry }).cursor).toBe(entry.slot);
    expect(run({ type: "selectEntry", entry, layout }).cursor).toBe(entry.slot);
  });
});

describe("the whole dex", () => {
  it("opens and closes on the same toggle", () => {
    expect(run({ type: "toggleDex" }).view).toBe("dex");
    expect(run({ type: "toggleDex" }, { type: "toggleDex" }).view).toBe("box");
  });

  it("gives way to the box view at the slot picked from it", () => {
    const state = run({ type: "toggleDex" }, { type: "selectEntry", entry, layout });
    expect(state).toMatchObject({ view: "box", box: entry.box, focused: entry });
  });

  it("gives way to the box view at a box picked from it", () => {
    const state = run({ type: "toggleDex" }, { type: "selectBox", box: 3, layout });
    expect(state).toMatchObject({ view: "box", box: 3, focused: null });
  });

  it("stays open while a search moves the box on screen", () => {
    const state = run({ type: "toggleDex" }, { type: "showHit", box: 5 });
    expect(state).toMatchObject({ view: "dex", box: 5 });
  });
});
