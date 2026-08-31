import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

// Vitest only auto-registers testing-library's cleanup when globals are on.
afterEach(cleanup);
beforeEach(() => localStorage.clear());

// Scoped to the box: the settings dialog carries a heading of its own.
const boxHeading = () => document.querySelector(".box__number")!.textContent;

const search = (text: string) =>
  fireEvent.change(screen.getByPlaceholderText("Search a Pokémon"), {
    target: { value: text },
  });

/** The app opens on Legends Z-A and loads its catalogue asynchronously. */
async function ready() {
  render(<App />);
  await waitFor(() => expect(boxHeading()).toBe("Box 1"), { timeout: 5000 });
}

describe("browsing while a search is active", () => {
  it("still pages between boxes", async () => {
    // A search used to pin you to its first hit: the settings object was
    // re-allocated every render, which invalidated the layout and results
    // memos, which re-fired the effect that jumps to the first match. Every
    // navigation was undone on the very next render.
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
    await waitFor(() =>
      expect(screen.getByText("Tap a slot in box 7.")).toBeTruthy(),
    );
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

  it("stops paging while the settings dialog is open", async () => {
    await ready();
    fireEvent.click(screen.getByLabelText("Settings"));
    await waitFor(() => expect(document.querySelector(".settings")).toBeTruthy());

    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(boxHeading()).toBe("Box 1");
  });
});
