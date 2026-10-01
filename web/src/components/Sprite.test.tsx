import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { Entry } from "../catalog";
import { Shiny, Sprite } from "./Sprite";

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  id: "watchog",
  species: "watchog",
  form: "watchog",
  gender: null,
  species_name: "Watchog",
  display_name: "Watchog",
  sprite: "/sprites/other-official-artwork-505.webp",
  shiny: "/sprites/shiny/other-official-artwork-505.webp",
  dex_no: 31,
  ...overrides,
});

const img = () => screen.getByRole("img") as HTMLImageElement;

afterEach(cleanup);

describe("Sprite", () => {
  it("follows the entry when a box cell is reused for the next box", () => {
    const { rerender } = render(<Sprite entry={entry()} />);
    rerender(<Sprite entry={entry({ sprite: "/sprites/other-official-artwork-673.webp" })} />);
    expect(img().getAttribute("src")).toBe("/sprites/other-official-artwork-673.webp");
  });

  it("uses the display name as alt text by default", () => {
    render(<Sprite entry={entry()} />);
    expect(img().alt).toBe("Watchog");
  });

  it("loads eagerly unless asked not to", () => {
    render(<Sprite entry={entry()} />);
    expect(img().getAttribute("loading")).toBe("eager");
    cleanup();
    render(<Sprite entry={entry()} lazy />);
    expect(img().getAttribute("loading")).toBe("lazy");
  });

  it("shows the shiny artwork while shiny is on", () => {
    render(
      <Shiny.Provider value={true}>
        <Sprite entry={entry()} />
      </Shiny.Provider>,
    );
    expect(img().getAttribute("src")).toBe("/sprites/shiny/other-official-artwork-505.webp");
  });
});
