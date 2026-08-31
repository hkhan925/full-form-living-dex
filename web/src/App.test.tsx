import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import App from "./App";

// Vitest only auto-registers testing-library's cleanup when globals are on.
afterEach(cleanup);
beforeEach(() => localStorage.clear());

const boxHeading = () => screen.getByRole("heading", { level: 2 }).textContent;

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
