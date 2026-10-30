import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Entry } from "./catalog";
import { Shiny, Sprite } from "./components/Sprite";
import { spriteUrl } from "./sprites";

vi.unmock("./sprites");

const entry = (dex: number): Entry => ({
  id: `${dex}`,
  species: `${dex}`,
  form: `${dex}`,
  gender: null,
  species_name: `${dex}`,
  display_name: `${dex}`,
  sprite: `/sprites/other-official-artwork-${dex}.webp`,
  shiny: `/sprites/shiny/other-official-artwork-${dex}.webp`,
  dex_no: dex,
});

const src = () => (screen.getByRole("img") as HTMLImageElement).getAttribute("src");
const loaded = (path: string) => {
  expect(src()).toMatch(/^data:image\/webp;base64,/);
  expect(src()).toBe(spriteUrl(path));
};

afterEach(cleanup);

describe("sprites", () => {
  it("never shows a reused box cell's previous sprite while the next one loads", async () => {
    // Watchog and Gogoat, in different buckets.
    const { rerender } = render(<Sprite entry={entry(505)} />);
    await waitFor(() => loaded(entry(505).sprite));
    rerender(<Sprite entry={entry(673)} />);
    expect(src()).toMatch(/^data:image\/gif/);
    await waitFor(() => loaded(entry(673).sprite));
  });

  it("loads the shiny artwork, and only that, while shiny is on", async () => {
    render(
      <Shiny.Provider value={true}>
        <Sprite entry={entry(722)} />
      </Shiny.Provider>,
    );
    await waitFor(() => loaded(entry(722).shiny));
    expect(spriteUrl(entry(722).sprite)).toBeUndefined();
  });
});
