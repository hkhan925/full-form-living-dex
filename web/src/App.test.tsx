import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "./App";

// The Maypop host, with an in-memory KV store standing in for the synced one.
const sdk = vi.hoisted(() => {
  const store = new Map<string, unknown>();
  const subscribers = new Set<{ prefix: string; cb: (entries: unknown[]) => void }>();
  const entries = (prefix: string) =>
    [...store]
      .filter(([key]) => key.startsWith(prefix))
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => ({ key, value, author: "me", updatedAt: "" }));
  const notify = () =>
    queueMicrotask(() => {
      for (const s of subscribers) s.cb(entries(s.prefix));
    });
  const maypop = {
    ready: () => Promise.resolve(),
    user: { id: "me" } as { id: string } | null,
    mode: "read-write" as "read-write" | "read-only",
    kv: {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: unknown) => {
        store.set(key, JSON.parse(JSON.stringify(value)));
        notify();
      },
      delete: async (key: string) => {
        store.delete(key);
        notify();
      },
      list: async (opts?: { prefix?: string }) => entries(opts?.prefix ?? ""),
      subscribe: (prefix: string, cb: (entries: unknown[]) => void) => {
        const s = { prefix, cb };
        subscribers.add(s);
        queueMicrotask(() => subscribers.has(s) && cb(entries(prefix)));
        return () => subscribers.delete(s);
      },
    },
  };
  return { store, maypop };
});
vi.mock("@basilica-digital/maypop-sdk", () => ({ maypop: sdk.maypop }));

// Vitest only auto-registers testing-library's cleanup when globals are on.
afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  sdk.store.clear();
  sdk.maypop.user = { id: "me" };
  sdk.maypop.mode = "read-write";
});

// Scoped to the box: the settings dialog carries a heading of its own.
const boxHeading = () => document.querySelector(".box__number")!.textContent;

const search = (text: string) =>
  fireEvent.change(screen.getByPlaceholderText("Search a Pokémon"), {
    target: { value: text },
  });

/** The app opens on Legends Z-A and loads its catalogue asynchronously. */
function pickGame(name: string) {
  fireEvent.click(screen.getByRole("button", { name: /^Game: / }));
  fireEvent.click(screen.getByRole("button", { name }));
}

async function ready() {
  render(<App />);
  await waitFor(() => expect(boxHeading()).toBe("Box 1"), { timeout: 5000 });
}

describe("browsing while a search is active", () => {
  it("still pages between boxes", async () => {
    // Regression: unstable settings identity re-fired the jump to the first hit.
    await ready();

    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.click(screen.getByLabelText("Next box"));
    await waitFor(() => expect(boxHeading()).toBe("Box 8"));

    fireEvent.click(screen.getByLabelText("Box 12"));
    await waitFor(() => expect(boxHeading()).toBe("Box 12"));
  });

  it("jumps to a match when the query changes, and only then", async () => {
    await ready();

    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.click(screen.getByLabelText("Box 3"));
    await waitFor(() => expect(boxHeading()).toBe("Box 3"));

    // A new query is a new question, so it may move the view again.
    search("pyroar");
    await waitFor(() => expect(boxHeading()).toBe("Box 3"));
    expect(screen.getByText("slots 6 – 7")).toBeTruthy();
  });

  it("leaves you where you are when the search is cleared", async () => {
    await ready();

    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    search("");
    await waitFor(() => expect(document.querySelector(".overview")).toBeTruthy());
    expect(boxHeading()).toBe("Box 7");
  });
});

describe("playing the rest of the box down", () => {
  it("dims a box that holds a match, and leaves one that does not alone", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    const dimmed = () => document.querySelectorAll(".cell--dim").length;
    const lit = () => document.querySelectorAll(".cell--lit").length;

    // Furfrou holds ten slots in box 7; the other twenty drop back.
    expect(lit()).toBe(10);
    expect(dimmed()).toBe(20);

    // Box 12 has no Furfrou. Greying all thirty would say nothing, so it stays
    // at full strength.
    fireEvent.click(screen.getByLabelText("Box 12"));
    await waitFor(() => expect(boxHeading()).toBe("Box 12"));
    expect(lit()).toBe(0);
    expect(dimmed()).toBe(0);
  });
});

describe("paging with the wheel and the arrow keys", () => {
  const stage = () => document.querySelector(".stage")!;

  it("pages with the arrow keys", async () => {
    await ready();

    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));

    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(boxHeading()).toBe("Box 3"));

    fireEvent.keyDown(window, { key: "ArrowLeft" });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
  });

  it("leaves the arrow keys to the search field once there is text to edit", async () => {
    await ready();
    const field = screen.getByPlaceholderText("Search a Pokémon");

    // Empty, the field has no caret to move, so the box takes the key. This is
    // what keeps the keys alive on load, when the field holds focus.
    field.focus();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));

    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    field.focus();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowLeft" });
    expect(boxHeading()).toBe("Box 7");
  });

  it("pages on a wheel notch over the box", async () => {
    await ready();

    fireEvent.wheel(stage(), { deltaY: 120 });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));

    fireEvent.wheel(stage(), { deltaY: -120 });
    await waitFor(() => expect(boxHeading()).toBe("Box 1"));
  });

  it("carries a trackpad's small deltas rather than tearing through the game", async () => {
    await ready();

    // Ten shallow deltas are one box, not ten.
    for (let i = 0; i < 10; i++) fireEvent.wheel(stage(), { deltaY: 8 });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
  });

  it("does not steal the wheel from the results panel", async () => {
    // Searching Alcremie puts 63 rows in the panel; the wheel has to scroll
    // them rather than page the box out from under the answer.
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.wheel(document.querySelector(".panel__body")!, { deltaY: 400 });
    expect(boxHeading()).toBe("Box 7");
  });

  it("keeps the wheel alive after you switch games", async () => {
    // Regression: the wheel stayed bound to the box element the switch removed.
    await ready();

    pickGame("Sword / Shield");
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Galar /),
      {
        timeout: 5000,
      },
    );

    fireEvent.wheel(stage(), { deltaY: 120 });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
  });

  it("opens every game in a sheet grouped by generation", async () => {
    await ready();
    const opener = screen.getByRole("button", { name: "Game: Legends Z-A" });
    opener.focus();
    fireEvent.click(opener);
    const sheet = screen.getByRole("dialog", { name: "Game" });
    expect(Array.from(sheet.querySelectorAll(".sheet__era"), (h) => h.textContent)).toEqual([
      "Gen IX",
      "Gen VIII",
      "Gen VII",
      "Gen VI",
      "Gen V",
      "Gen IV",
      "Gen III",
      "Gen II",
      "Gen I",
    ]);
    expect(sheet.querySelectorAll(".sheet__tile")).toHaveLength(21);
    expect(sheet.querySelector(".sheet__gen")!.getAttribute("aria-label")).toBe("Pokémon HOME");
    expect(screen.getByRole("button", { name: "Legends Z-A" }).getAttribute("aria-current")).toBe(
      "true",
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Game" })).toBeNull();
    expect(document.activeElement).toBe(opener);

    pickGame("Ruby / Sapphire");
    expect(screen.queryByRole("dialog", { name: "Game" })).toBeNull();
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Hoenn /),
      {
        timeout: 5000,
      },
    );
    expect(screen.getByRole("button", { name: "Game: Ruby / Sapphire" })).toBeTruthy();
  });

  it("stops paging while the settings dialog is open", async () => {
    await ready();
    fireEvent.click(screen.getByLabelText("Settings"));
    await waitFor(() => expect(document.querySelector(".settings")).toBeTruthy());

    fireEvent.keyDown(window, { key: "ArrowRight" });
    swipe(document.querySelector(".box")!, -120, 0);
    expect(boxHeading()).toBe("Box 1");
  });
});

describe("the keyboard", () => {
  const cell = (slot: number) => document.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;

  it("walks the box with the arrow keys, one tab stop, and opens a slot on Enter", async () => {
    await ready();
    expect(document.querySelectorAll('.cell[tabindex="0"]')).toHaveLength(1);

    cell(1).focus();
    fireEvent.keyDown(cell(1), { key: "ArrowDown" });
    expect(document.activeElement).toBe(cell(7));
    fireEvent.keyDown(cell(7), { key: "ArrowRight" });
    expect(document.activeElement).toBe(cell(8));
    // The box's own arrows, not a page.
    expect(boxHeading()).toBe("Box 1");

    fireEvent.click(cell(8)); // what Enter does on a button
    expect(document.querySelector(".cell--focused")).toBe(cell(8));
  });

  it("carries across the edge into the next box", async () => {
    await ready();
    cell(12).focus();
    fireEvent.keyDown(cell(12), { key: "ArrowRight" });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
    expect(document.activeElement).toBe(cell(7));
  });

  it("still pages with left and right when the box does not have focus", async () => {
    await ready();
    screen.getByLabelText("Settings").focus();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
  });

  it("steps from the search into its results and back", async () => {
    await ready();
    const field = screen.getByPlaceholderText("Search a Pokémon");
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));
    field.focus();

    fireEvent.keyDown(field, { key: "ArrowDown" });
    const head = document.querySelector(".answer__head");
    expect(document.activeElement).toBe(head);

    fireEvent.keyDown(head!, { key: "ArrowDown" });
    const row = document.querySelector(".forms__row");
    expect(document.activeElement).toBe(row);

    fireEvent.keyDown(row!, { key: "ArrowUp" });
    fireEvent.keyDown(head!, { key: "ArrowUp" });
    expect(document.activeElement).toBe(field);
  });

  it("focuses the search on / and opens the game sheet and settings on G and S", async () => {
    await ready();
    const field = screen.getByPlaceholderText("Search a Pokémon");
    cell(1).focus();
    fireEvent.keyDown(window, { key: "/" });
    expect(document.activeElement).toBe(field);

    // Typing in the field is typing, not a shortcut.
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.queryByRole("dialog", { name: "Game" })).toBeNull();

    cell(1).focus();
    fireEvent.keyDown(window, { key: "g" });
    expect(screen.getByRole("dialog", { name: "Game" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });

    fireEvent.keyDown(window, { key: "s" });
    await waitFor(() => expect(document.querySelector(".settings")).toBeTruthy());
  });

  it("opens the help on ? and from its button", async () => {
    await ready();
    cell(1).focus();
    fireEvent.keyDown(window, { key: "?" });
    expect(screen.getByRole("dialog", { name: "Help" })).toBeTruthy();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Help" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Help" }));
    const help = screen.getByRole("dialog", { name: "Help" });
    expect(help.textContent).toContain("Whole Pokédex View");
    fireEvent.click(screen.getByLabelText("Close help"));
    expect(screen.queryByRole("dialog", { name: "Help" })).toBeNull();
  });
});

/** One finger from the middle of the element, moved by dx, dy. */
function swipe(el: Element, dx: number, dy: number, fingers = 1) {
  const at = (x: number, y: number) => ({ clientX: 200 + x, clientY: 300 + y });
  const down = Array.from({ length: fingers }, (_, i) => at(i * 40, 0));
  fireEvent.touchStart(el, { touches: down, changedTouches: down });
  fireEvent.touchMove(el, { touches: [at(dx, dy)], changedTouches: [at(dx, dy)] });
  fireEvent.touchEnd(el, { touches: [], changedTouches: [at(dx, dy)] });
}

describe("swiping between boxes", () => {
  const grid = () => document.querySelector(".box")!;

  it("pages one box each way", async () => {
    await ready();

    swipe(grid(), -120, 10);
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));

    swipe(grid(), 120, -10);
    await waitFor(() => expect(boxHeading()).toBe("Box 1"));
  });

  it("leaves a vertical scroll alone, even one that drifts sideways", async () => {
    await ready();

    swipe(grid(), 70, 200);
    swipe(grid(), 20, 0);
    expect(boxHeading()).toBe("Box 1");
  });

  it("leaves a pinch alone", async () => {
    await ready();

    swipe(grid(), -120, 0, 2);
    expect(boxHeading()).toBe("Box 1");
  });

  it("clears the focused slot, like the arrows", async () => {
    await ready();
    fireEvent.click(document.querySelector(".cell")!);
    expect(document.querySelector(".cell--focused")).toBeTruthy();

    swipe(grid(), -120, 0);
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
    expect(document.querySelector(".cell--focused")).toBeNull();
  });
});

const searchField = () => screen.getByPlaceholderText("Search a Pokémon") as HTMLInputElement;

/** What a real tap on a cell does to focus, which fireEvent.click does not. */
const clickCell = (el: Element) => {
  searchField().blur();
  fireEvent.click(el);
};

describe("a search that goes dormant", () => {
  const lit = () => document.querySelectorAll(".cell--lit").length;

  it("shows the slot you tapped, and keeps the query", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));
    expect(lit()).toBe(10);

    clickCell(document.querySelector(".cell--dim")!);

    await waitFor(() => expect(document.querySelector(".portrait")).toBeTruthy());
    expect(lit()).toBe(0);
    expect(searchField().value).toBe("furfrou");
  });

  it("wakes without moving you off the box you paged to", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    clickCell(document.querySelector(".cell--dim")!);
    await waitFor(() => expect(lit()).toBe(0));

    fireEvent.click(screen.getByLabelText("Box 12"));
    await waitFor(() => expect(boxHeading()).toBe("Box 12"));

    searchField().focus();

    await waitFor(() => expect(document.querySelector(".answer")).toBeTruthy());
    expect(boxHeading()).toBe("Box 12");
  });

  it("stays awake when you page away", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.click(screen.getByLabelText("Next box"));
    await waitFor(() => expect(boxHeading()).toBe("Box 8"));
    expect(document.querySelector(".answer")).toBeTruthy();
  });

  it("stays awake when you tap a form in the results", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.click(document.querySelectorAll(".forms__row")[3]);
    await waitFor(() => expect(document.querySelector(".cell--focused")).toBeTruthy());
    expect(lit()).toBe(10);
  });

  it("lets go of a tapped slot when a search finds nothing", async () => {
    await ready();
    clickCell(document.querySelectorAll(".cell")[8]);
    expect(document.querySelector(".cell--focused")).toBeTruthy();

    search("xyz");
    await waitFor(() => expect(document.querySelector(".cell--focused")).toBeNull());
    expect(boxHeading()).toBe("Box 1");
  });

  it("lets go of a tapped slot when a search wakes", async () => {
    await ready();
    search("xyz");
    clickCell(document.querySelectorAll(".cell")[8]);
    expect(document.querySelector(".cell--focused")).toBeTruthy();

    searchField().focus();
    await waitFor(() => expect(document.querySelector(".cell--focused")).toBeNull());
  });

  it("wakes on an edit, and a new query may still move you", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    clickCell(document.querySelector(".cell--dim")!);
    await waitFor(() => expect(lit()).toBe(0));

    search("pyroar");
    await waitFor(() => expect(boxHeading()).toBe("Box 3"));
    expect(screen.getByText("slots 6 – 7")).toBeTruthy();
  });

  it("goes dormant on Escape without clearing the field", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.keyDown(searchField(), { key: "Escape" });
    await waitFor(() => expect(lit()).toBe(0));
    expect(searchField().value).toBe("furfrou");

    // Escape blurs, which is what hands the arrow keys back to the box.
    fireEvent.keyDown(window, { key: "ArrowRight" });
    await waitFor(() => expect(boxHeading()).toBe("Box 8"));
  });

  it("keeps the answer when the slot you tap is empty", async () => {
    // Z-A's Lumiose dex ends part-way through box 10, so the last slots there
    // are empty. Trading the answer for "tap a slot" would be a bad bargain.
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));

    fireEvent.click(screen.getByLabelText("Box 10"));
    await waitFor(() => expect(boxHeading()).toBe("Box 10"));
    clickCell(document.querySelector(".cell--void")!);

    expect(document.querySelector(".answer")).toBeTruthy();
  });
});

describe("naming the cells for a screen reader", () => {
  it("names a filled cell by its Pokémon and form, then its slot", async () => {
    await ready();
    search("pyroar");
    await waitFor(() => expect(boxHeading()).toBe("Box 3"));

    expect(screen.getByRole("button", { name: "Pyroar (Male), slot 6" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Pyroar (Female), slot 7" })).toBeTruthy();
  });

  it("says the gender in words where the name carries a symbol", async () => {
    await ready();
    search("meganium");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /^Meganium \(Female\), slot \d+$/ })).toBeTruthy(),
    );
  });

  it("names an empty cell as empty", async () => {
    await ready();
    fireEvent.click(screen.getByLabelText("Box 10"));
    await waitFor(() => expect(boxHeading()).toBe("Box 10"));
    const empty = document.querySelector(".cell--void")!;
    expect(empty.getAttribute("aria-label")).toMatch(/^Slot \d+, empty$/);
  });
});

describe("reading more about what is in the slot", () => {
  const nameLink = () => document.querySelector(".portrait__link") as HTMLAnchorElement;

  it("makes the species name a link to its Bulbapedia page", async () => {
    await ready();
    search("furfrou");
    await waitFor(() => expect(boxHeading()).toBe("Box 7"));
    clickCell(document.querySelector(".cell--lit")!);

    expect(nameLink().href).toBe("https://bulbapedia.bulbagarden.net/wiki/Furfrou_(Pok%C3%A9mon)");
    // Leaving the app would cost the box you are on, which is the answer.
    expect(nameLink().target).toBe("_blank");
    expect(nameLink().rel).toBe("noopener noreferrer");
  });

  it("spells a name the slug cannot, and links it", async () => {
    await ready();
    search("flabebe");
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
    clickCell(document.querySelector(".cell--lit")!);

    expect(nameLink().textContent).toBe("Flabébé");
    expect(nameLink().href).toBe(
      "https://bulbapedia.bulbagarden.net/wiki/Flab%C3%A9b%C3%A9_(Pok%C3%A9mon)",
    );
    // The form reads as itself rather than as the tail of a slug: the flower
    // is what tells the five Flabébé apart on a screen.
    expect(document.querySelector(".portrait__form")!.textContent).toBe("Red Flower");
  });
});

describe("a form label", () => {
  it("sets the gender beside the region without a comma", async () => {
    await ready();
    search("raichu");
    await waitFor(() => expect(document.querySelector(".cell--lit")).not.toBeNull());
    clickCell(document.querySelector(".cell--lit")!);

    // The original is named for its region because Alolan Raichu sits beside it.
    expect(document.querySelector(".portrait__form")!.textContent).toBe("Kanto ♂");
  });
});

describe("an unnumbered evolution", () => {
  it("is named for its region and claims no dex", async () => {
    sdk.store.set("private/me/settings/scarlet-violet", { undexed: true });
    await ready();
    pickGame("Scarlet / Violet");
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Paldea/),
      { timeout: 5000 },
    );
    search("perrserker");
    await waitFor(() => expect(document.querySelector(".cell--lit")).not.toBeNull());
    expect(document.querySelector(".answer__head .eyebrow")!.textContent).toBe("Perrserker");
    clickCell(document.querySelector(".cell--lit")!);

    expect(document.querySelector(".portrait__form")!.textContent).toBe("Galarian");
    expect(document.querySelector(".portrait__dex")).toBeNull();
  });

  it("keeps its picture in the evolution line while left out of the boxes", async () => {
    await ready();
    pickGame("Scarlet / Violet");
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Paldea/),
      { timeout: 5000 },
    );
    search("sneasel");
    fireEvent.click(await screen.findByTitle(/— Sneasel \(Hisuian, ♂\)$/));

    const sneasler = await waitFor(() => {
      const face = [...document.querySelectorAll(".evo__face")].find((el) =>
        /Sneasler/.test(el.textContent ?? ""),
      );
      expect(face).toBeDefined();
      return face!;
    });
    expect(sneasler.tagName).toBe("SPAN");
    expect(sneasler.querySelector("img.evo__sprite")).not.toBeNull();
  });
});

describe("the tapped slot", () => {
  it("names the dex number under the name and the slot in the corner", async () => {
    await ready();
    clickCell(screen.getByLabelText(/, slot 3$/));

    await waitFor(() => expect(document.querySelector(".portrait")).toBeTruthy());
    // Forms counted even inside one box, as the search list counts them.
    expect(document.querySelector(".portrait__dex")!.textContent).toBe("Lumiose #3 · 2 forms");
    expect(document.querySelector(".portrait__slot")!.textContent).toBe("Slot 3");
  });

  it("says how the game gives it", async () => {
    await ready();
    clickCell(screen.getByLabelText(/, slot 1$/));

    await waitFor(() => expect(document.querySelector(".portrait")).toBeTruthy());
    const how = screen.getByRole("list", { name: "How to get" });
    expect([...how.querySelectorAll("li")].map((li) => li.textContent)).toEqual(["Wild", "Gift"]);
  });

  it("gives no count for a species with one form", async () => {
    await ready();
    clickCell(screen.getByLabelText(/, slot 1$/));

    await waitFor(() => expect(document.querySelector(".portrait")).toBeTruthy());
    expect(document.querySelector(".run")).toBeNull();
  });
});

describe("a saved offset from before it was removed", () => {
  it("is ignored, so the dex starts in box 1", async () => {
    sdk.store.set("private/me/settings/legends-za", { offset_boxes: 3 });
    await ready();
    expect(document.querySelector(".box__dex")!.textContent).toBe("Lumiose 001–027");
    expect(document.querySelector(".gear")!.classList.contains("is-dirty")).toBe(false);
  });
});

describe("before a slot is tapped", () => {
  it("shows the game's totals and jumps to where each dex starts", async () => {
    await ready();

    const totals = [...document.querySelectorAll(".overview__number")].map((n) => n.textContent);
    expect(totals).toEqual(["462", "16"]);

    fireEvent.click(screen.getByRole("button", { name: /^Hyperspace/ }));
    await waitFor(() => expect(boxHeading()).toBe("Box 11"));
  });
});

describe("the whole dex", () => {
  const toggle = () => screen.getByRole("button", { name: "Whole dex" });

  it("draws every box and opens on the one you were on", async () => {
    await ready();
    fireEvent.click(screen.getByRole("button", { name: "Next box" }));
    fireEvent.click(toggle());

    expect(toggle().getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelectorAll(".mini")).toHaveLength(16);
    expect(document.querySelectorAll(".mini__slot:not(.is-void)")).toHaveLength(462);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /^Box 2, / }));
    expect(document.querySelector(".box__number")).toBeNull();
  });

  it("goes to the slot you tap, showing it", async () => {
    await ready();
    fireEvent.click(toggle());
    const slot = document.querySelector('[data-box="3"] [data-slot="7"]')!;
    fireEvent.click(slot);

    await waitFor(() => expect(boxHeading()).toBe("Box 3"));
    expect(document.querySelector('[data-slot="7"]')!.className).toContain("cell--focused");
    expect(toggle().getAttribute("aria-pressed")).toBe("false");
  });

  it("goes to a box picked from the keyboard", async () => {
    await ready();
    (document.activeElement as HTMLElement).blur();
    fireEvent.keyDown(window, { key: "z" });
    fireEvent.click(screen.getByRole("button", { name: /^Box 12, Hyperspace/ }));
    await waitFor(() => expect(boxHeading()).toBe("Box 12"));
  });

  it("lights a search's matches across every box", async () => {
    await ready();
    search("furfrou");
    fireEvent.click(toggle());
    expect(document.querySelectorAll(".mini__slot.is-lit")).toHaveLength(10);
  });
});

describe("theme", () => {
  async function open() {
    await ready();
    fireEvent.click(screen.getByLabelText("Settings", { selector: "button" }));
    await waitFor(() => expect(document.querySelector(".settings")).toBeTruthy());
  }

  it("switches theme from settings", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});

describe("searching for a name you cannot type", () => {
  const found = () => document.querySelector(".answer .eyebrow")!.textContent!.split(" · ")[0];

  it("finds a species whose name carries an accent", async () => {
    await ready();
    search("flabebe");
    await waitFor(() => expect(found()).toBe("Flabébé"));
  });

  it("finds one whose name carries an apostrophe", async () => {
    // Typed without it, because the apostrophe the name is spelt with is a
    // typographic one that no keyboard has.
    await ready();
    search("farfetchd");
    await waitFor(() => expect(found()).toBe("Farfetch’d"));
  });

  it("finds one whose name carries a full stop", async () => {
    await ready();
    search("mr mime");
    await waitFor(() => expect(found()).toBe("Mr. Mime"));
  });

  it("finds one whose name carries a colon", async () => {
    await ready();
    pickGame("Sword / Shield");
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Galar /),
      {
        timeout: 5000,
      },
    );
    search("type null");
    await waitFor(() => expect(found()).toBe("Type: Null"));
  });

  it("still finds an ordinary name, which is the path this could break", async () => {
    await ready();
    pickGame("Scarlet / Violet");
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Paldea /),
      {
        timeout: 5000,
      },
    );
    search("wo chien");
    await waitFor(() => expect(found()).toBe("Wo-Chien"));
  });
});

describe("a search that finds nothing in this game", () => {
  it("forgives a typo", async () => {
    await ready();
    search("charzard");
    await waitFor(() =>
      expect(document.querySelector(".answer .eyebrow")!.textContent).toMatch(/^Charizard · /),
    );
  });

  it("offers the games that have it, and switches to one there", async () => {
    await ready();
    search("sprigatito");
    await waitFor(() => expect(document.querySelector(".panel .forms")).not.toBeNull(), {
      timeout: 5000,
    });
    const rows = [...document.querySelectorAll<HTMLElement>(".panel .forms__row")];
    expect(rows.map((row) => row.textContent)).toEqual([
      "Pokémon HOMEBox 42",
      "Scarlet / VioletBox 1",
    ]);

    fireEvent.click(rows[0]);
    await waitFor(() => expect(boxHeading()).toBe("Box 42"), { timeout: 5000 });
    expect(screen.getByRole("button", { name: /^Game: / }).getAttribute("aria-label")).toBe(
      "Game: Pokémon HOME",
    );
    expect(document.querySelector(".answer .eyebrow")!.textContent).toMatch(/^Sprigatito · /);
  });
});

describe("the evolution line in the panel", () => {
  const stages = () =>
    [...document.querySelectorAll(".evo__stage")].map((li) =>
      li.textContent!.replace(/\s+/g, " ").trim(),
    );

  const marked = () =>
    [...document.querySelectorAll(".evo__face.is-here")].map((el) =>
      el.textContent!.replace(/\s+/g, " ").trim(),
    );

  /** Search for it, then tap its slot - the gesture that puts the search down
      and hands the panel back to the inspector. */
  async function openPichu() {
    search("pichu");
    fireEvent.click(await screen.findByTitle(/— Pichu$/));
    await waitFor(() => expect(stages()).toHaveLength(4));
  }

  it("shows the whole line from the bottom of it", async () => {
    // Upstream writes Pikachu both gated and ungated in this chain.
    await ready();
    await openPichu();

    expect(stages()[0]).toContain("Pichu");
    expect(stages()[1]).toContain("Pikachu");
    expect(stages()[3]).toContain("Raichu (Alolan)");
  });

  it("marks the one row you are on, not every row it could be", async () => {
    // Plain Raichu's node has no form, so matching by species marks both.
    await ready();
    await openPichu();

    const alolan = [...document.querySelectorAll(".evo__face")].find((el) =>
      /Alolan/.test(el.textContent ?? ""),
    )!;
    fireEvent.click(alolan);

    await waitFor(() => expect(marked()).toHaveLength(1));
    expect(marked()[0]).toContain("Alolan");
  });
});

describe("the settings dialog", () => {
  const gear = () => screen.getByLabelText("Settings", { selector: "button" });
  const dialog = () => document.querySelector<HTMLElement>(".settings");

  async function open() {
    await ready();
    // A real click focuses the button; fireEvent.click does not.
    gear().focus();
    fireEvent.click(gear());
    await waitFor(() => expect(dialog()).toBeTruthy());
  }

  it("takes focus and hides the page behind it", async () => {
    await open();

    expect(document.activeElement).toBe(dialog());
    expect(dialog()!.getAttribute("aria-modal")).toBe("true");
    expect(document.querySelector(".top")!.hasAttribute("inert")).toBe(true);
    expect(document.querySelector(".main")!.hasAttribute("inert")).toBe(true);
  });

  it("closes on Escape and hands focus back to the gear", async () => {
    await open();

    fireEvent.keyDown(dialog()!, { key: "Escape" });
    await waitFor(() => expect(dialog()).toBeNull());
    expect(document.activeElement).toBe(gear());
    expect(document.querySelector(".top")!.hasAttribute("inert")).toBe(false);
  });

  it("closes on the scrim and hands focus back to the gear", async () => {
    await open();

    fireEvent.click(document.querySelector(".scrim")!);
    await waitFor(() => expect(dialog()).toBeNull());
    expect(document.activeElement).toBe(gear());
  });
});

describe("the box rail", () => {
  /** jsdom has no layout, so lay the ticks out 10px apart with 2px gaps. */
  function layOutTicks() {
    document.querySelectorAll<HTMLElement>(".rail__tick").forEach((tick) => {
      const left = (Number(tick.dataset.box) - 1) * 10;
      tick.getBoundingClientRect = () => ({ left, right: left + 8 }) as DOMRect;
    });
  }
  const rail = () => document.querySelector(".rail")!;

  it("goes to the nearest box when pressed between ticks", async () => {
    await ready();
    layOutTicks();

    fireEvent.pointerDown(rail(), { button: 0, clientX: 49 });
    fireEvent.pointerUp(rail(), { button: 0, clientX: 49 });
    await waitFor(() => expect(boxHeading()).toBe("Box 5"));
  });

  it("pages along as a press slides across it", async () => {
    await ready();
    layOutTicks();

    fireEvent.pointerDown(rail(), { button: 0, clientX: 4 });
    fireEvent.pointerMove(rail(), { clientX: 34 });
    await waitFor(() => expect(boxHeading()).toBe("Box 4"));
    fireEvent.pointerMove(rail(), { clientX: 94 });
    await waitFor(() => expect(boxHeading()).toBe("Box 10"));
    fireEvent.pointerUp(rail(), { clientX: 94 });

    // Once released, passing over it does nothing.
    fireEvent.pointerMove(rail(), { clientX: 4 });
    expect(boxHeading()).toBe("Box 10");
  });
});

describe("telling a screen reader what changed", () => {
  const status = () => screen.getByRole("status").textContent;

  it("reads the answer once typing pauses", async () => {
    await ready();
    search("py");
    search("pyroar");
    await waitFor(() => expect(status()).toBe("Pyroar, Box 3, slots 6 – 7"), { timeout: 2000 });

    search("zzz");
    await waitFor(() => expect(status()).toBe("No match for “zzz” in Legends Z-A."), {
      timeout: 2000,
    });
  });

  it("reads the games that have it when this one does not", async () => {
    await ready();
    search("sprigatito");
    await waitFor(
      () =>
        expect(status()).toBe(
          "No match for “sprigatito” in Legends Z-A. Pokémon HOME, box 42; Scarlet / Violet, box 1.",
        ),
      { timeout: 5000 },
    );
  });

  it("reads the box and its dex when paging", async () => {
    await ready();
    fireEvent.click(screen.getByLabelText("Next box"));
    await waitFor(() => expect(boxHeading()).toBe("Box 2"));
    expect(status()).toBe(`Box 2, ${document.querySelector(".box__dex")!.textContent}`);
  });
});

describe("bringing the change into view on a phone", () => {
  const scrolled: Element[] = [];

  beforeEach(() => {
    scrolled.length = 0;
    vi.stubGlobal("matchMedia", (query: string) => ({ matches: query === "(max-width: 900px)" }));
    Element.prototype.scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete (Element.prototype as Partial<Element>).scrollIntoView;
  });

  it("scrolls to the panel on a tap, and back to the box from the panel", async () => {
    await ready();
    search("pichu");
    fireEvent.click(await screen.findByTitle(/— Pichu$/));
    await waitFor(() => expect(scrolled.at(-1)?.className).toBe("panel"));

    const pikachu = [...document.querySelectorAll(".evo__face")].find((el) =>
      /Pikachu/.test(el.textContent ?? ""),
    )!;
    fireEvent.click(pikachu);
    await waitFor(() => expect(scrolled.at(-1)?.className).toBe("stage"));
  });
});

describe("tracking what is caught", () => {
  const cell = (slot: number) => screen.getByLabelText(new RegExp(`, slot ${slot}(, caught)?$`));

  async function track() {
    await ready();
    fireEvent.click(screen.getByLabelText("Settings", { selector: "button" }));
    fireEvent.click(screen.getByLabelText(/Track caught/));
    fireEvent.click(screen.getByLabelText("Close settings"));
  }

  it("stays out of the way until it is turned on", async () => {
    await ready();
    expect(document.querySelector(".box__count")!.textContent).toBe("30 / 30 filled");
    clickCell(cell(1));
    await waitFor(() => expect(document.querySelector(".portrait")).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Caught" })).toBeNull();
  });

  it("marks a slot from its details and counts it in the box, the rail and the overview", async () => {
    await track();
    expect(document.querySelector(".box__count")!.textContent).toBe("0 / 30 caught");

    clickCell(cell(1));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    expect(screen.getByRole("button", { name: "Caught" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(cell(1).getAttribute("aria-label")).toMatch(/, caught$/);
    expect(document.querySelector(".box__count")!.textContent).toBe("1 / 30 caught");

    // Paging lets go of the slot, so the panel shows the overview again.
    fireEvent.click(screen.getByLabelText("Next box"));
    const totals = [...document.querySelectorAll(".overview__number")].map((n) => n.textContent);
    expect(totals).toEqual(["462", "16", "1"]);
    expect(document.querySelector(".overview__where")!.textContent).toBe("boxes 1–10 · 1 / 299");
  });

  it("marks a slot with a long press, without opening it", async () => {
    await track();
    fireEvent.pointerDown(cell(2), { button: 0 });
    await waitFor(() => expect(cell(2).getAttribute("aria-label")).toMatch(/, caught$/));
    fireEvent.pointerUp(cell(2));
    fireEvent.click(cell(2));
    expect(document.querySelector(".portrait")).toBeNull();
  });

  it("finishes a box on the rail once every slot is caught", async () => {
    await track();
    for (let slot = 1; slot <= 30; slot++) {
      clickCell(cell(slot));
      fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    }
    expect(screen.getByRole("button", { name: "Box 1, caught" })).toBeTruthy();
  });

  it("keeps the mark on the form when a setting moves it", async () => {
    await track();
    clickCell(cell(30));
    const name = cell(30).getAttribute("aria-label")!.split(",")[0];
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));

    fireEvent.click(screen.getByLabelText("Settings", { selector: "button" }));
    fireEvent.click(screen.getByLabelText(/Gender differences/));
    fireEvent.click(screen.getByLabelText("Close settings"));
    expect(screen.getAllByLabelText(new RegExp(`^${name}, slot \\d+, caught$`))).toHaveLength(1);
  });

  it("plays down what is caught when only the missing are wanted", async () => {
    await track();
    clickCell(cell(1));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    expect(document.querySelector(".cell--got")).toBeNull();

    fireEvent.click(screen.getByLabelText("Settings", { selector: "button" }));
    fireEvent.click(screen.getByLabelText(/Missing only/));
    expect(document.querySelectorAll(".cell--got")).toHaveLength(1);
  });

  it("remembers the marks per game", async () => {
    await track();
    clickCell(cell(1));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    cleanup();

    await ready();
    expect(document.querySelector(".box__count")!.textContent).toBe("1 / 30 caught");
    pickGame("Scarlet / Violet");
    await waitFor(
      () => expect(document.querySelector(".box__dex")!.textContent).toMatch(/^Paldea/),
      { timeout: 5000 },
    );
    expect(document.querySelector(".box__count")!.textContent).toBe("0 / 30 caught");
    // One value per game, not a key per entry: a device syncs at most 5,000 keys.
    expect(sdk.store.get("private/me/caught/legends-za")).toHaveLength(1);
  });

  it("takes marks made on another device", async () => {
    await track();
    clickCell(cell(1));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    const marked = sdk.store.get("private/me/caught/legends-za");

    await sdk.maypop.kv.set("private/me/caught/legends-za", []);
    await waitFor(() =>
      expect(document.querySelector(".box__count")!.textContent).toBe("0 / 30 caught"),
    );
    await sdk.maypop.kv.set("private/me/caught/legends-za", marked);
    await waitFor(() =>
      expect(document.querySelector(".box__count")!.textContent).toBe("1 / 30 caught"),
    );
  });

  it("marks for the session without saving when the viewer can't write", async () => {
    sdk.maypop.mode = "read-only";
    await track();
    clickCell(cell(1));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    expect(document.querySelector(".box__count")!.textContent).toBe("1 / 30 caught");
    expect(sdk.store.size).toBe(0);
  });
});

describe("shiny", () => {
  const cell = (slot: number) => screen.getByLabelText(new RegExp(`, slot ${slot}(, caught)?$`));
  const sprite = (slot: number) => cell(slot).querySelector("img")!.getAttribute("src");

  function setShiny() {
    fireEvent.click(screen.getByLabelText("Settings", { selector: "button" }));
    fireEvent.click(screen.getByLabelText(/Shiny/));
    fireEvent.click(screen.getByLabelText("Close settings"));
  }

  it("draws every slot with its shiny artwork, in the same place", async () => {
    await ready();
    const name = cell(1).getAttribute("aria-label");
    expect(sprite(1)).not.toMatch(/^\/sprites\/shiny\//);

    setShiny();
    expect(sprite(1)).toMatch(/^\/sprites\/shiny\//);
    expect(cell(1).getAttribute("aria-label")).toBe(name);

    cleanup();
    await ready();
    expect(sprite(1)).toMatch(/^\/sprites\/shiny\//);
  });

  it("says so where a form is never shiny, and shows it as it is", async () => {
    await ready();
    setShiny();
    search("magearna");
    await waitFor(() => expect(document.querySelector(".cell--lit")).toBeTruthy());
    const lit = document.querySelector(".cell--lit")!;
    expect(lit.querySelector("img")!.getAttribute("src")).not.toMatch(/^\/sprites\/shiny\//);
    clickCell(lit);
    expect(document.querySelector(".portrait__dex")!.textContent).toMatch(/· Never shiny$/);

    setShiny();
    expect(document.querySelector(".portrait__dex")!.textContent).not.toMatch(/Never shiny/);
  });

  it("keeps shiny marks apart from the others", async () => {
    await ready();
    fireEvent.click(screen.getByLabelText("Settings", { selector: "button" }));
    fireEvent.click(screen.getByLabelText(/Track caught/));
    fireEvent.click(screen.getByLabelText("Close settings"));
    clickCell(cell(1));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    expect(document.querySelector(".box__count")!.textContent).toBe("1 / 30 caught");

    setShiny();
    expect(document.querySelector(".box__count")!.textContent).toBe("0 / 30 caught");
    clickCell(cell(2));
    fireEvent.click(screen.getByRole("button", { name: "Caught" }));
    expect(cell(2).getAttribute("aria-label")).toMatch(/, caught$/);
    expect(cell(1).getAttribute("aria-label")).not.toMatch(/, caught$/);

    setShiny();
    expect(cell(1).getAttribute("aria-label")).toMatch(/, caught$/);
    expect(cell(2).getAttribute("aria-label")).not.toMatch(/, caught$/);
  });
});
