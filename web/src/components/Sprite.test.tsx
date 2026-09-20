import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Sprite } from "./Sprite";
import type { Entry } from "../types";

const entry = (overrides: Partial<Entry> = {}): Entry => ({
  species: "watchog",
  variety: "watchog",
  form: "watchog",
  gender: null,
  species_name: "Watchog",
  display_name: "Watchog",
  sprite_url: "/sprites/other-official-artwork-505.webp",
  sprite_source: "https://example.invalid/505.png",
  sprite_tier: "artwork",
  dex: "lumiose-city",
  dex_no: 31,
  legendary_alt: false,
  appendix: false,
  reducible: null,
  reduce_rank: 0,
  repeat: false,
  ...overrides,
});

const img = () => screen.getByRole("img") as HTMLImageElement;

// Vitest only auto-registers testing-library's cleanup when globals are on.
afterEach(cleanup);

describe("Sprite", () => {
  it("follows the entry when the same instance is reused", () => {
    // Box cells are keyed by slot, so paging between boxes re-renders these
    // components in place rather than remounting them. Holding the src in
    // state made every box show box 1's sprites.
    const { rerender } = render(<Sprite entry={entry()} />);
    expect(img().getAttribute("src")).toBe(
      "/sprites/other-official-artwork-505.webp",
    );

    rerender(
      <Sprite
        entry={entry({
          species: "gogoat",
          display_name: "Gogoat",
          sprite_url: "/sprites/other-official-artwork-673.webp",
        })}
      />,
    );
    expect(img().getAttribute("src")).toBe(
      "/sprites/other-official-artwork-673.webp",
    );
  });

  it("falls back to the upstream url when the local file is missing", () => {
    render(<Sprite entry={entry()} />);
    fireEvent.error(img());
    expect(img().getAttribute("src")).toBe("https://example.invalid/505.png");
  });

  it("does not carry a failure over to the next entry in the slot", () => {
    const { rerender } = render(<Sprite entry={entry()} />);
    fireEvent.error(img());
    expect(img().getAttribute("src")).toBe("https://example.invalid/505.png");

    rerender(
      <Sprite
        entry={entry({
          sprite_url: "/sprites/other-official-artwork-673.webp",
          sprite_source: "https://example.invalid/673.png",
        })}
      />,
    );
    expect(img().getAttribute("src")).toBe(
      "/sprites/other-official-artwork-673.webp",
    );
  });

  it("uses the display name as alt text by default", () => {
    render(<Sprite entry={entry()} />);
    expect(img().alt).toBe("Watchog");
  });

  it("loads eagerly unless the caller says the list can run off screen", () => {
    // A deferred load on a reused element shows the slot's previous occupant
    // rather than nothing, which is a wrong answer wearing the right slot
    // number - worse than a blank, and worth a test of its own.
    render(<Sprite entry={entry()} />);
    expect(img().getAttribute("loading")).toBe("eager");

    cleanup();
    render(<Sprite entry={entry()} lazy />);
    expect(img().getAttribute("loading")).toBe("lazy");
  });
});
