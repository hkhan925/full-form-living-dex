import { boxContents, type Layout } from "./layout";

// The last call's images, held so the browser keeps them decoded.
let held: HTMLImageElement[] = [];

/**
 * Fetches and decodes the sprites of a box and of the boxes either side, so
 * paging shows pictures that are ready rather than swapping in 30 loads at
 * once. Resolves when every one has loaded or failed.
 */
export function preloadBoxes(layout: Layout, box: number, shiny: boolean): Promise<void> {
  const urls = new Set<string>();
  // The box on screen first, so its requests go out first.
  for (const b of [box, box + 1, box - 1]) {
    if (b < 1 || b > layout.boxes) continue;
    for (const entry of boxContents(layout, b).values())
      urls.add(shiny ? entry.shiny : entry.sprite);
  }
  held = [...urls].map((url) => {
    const img = new Image();
    img.src = url;
    return img;
  });
  // jsdom has no decode.
  return Promise.all(held.map((img) => img.decode?.().catch(() => {}))).then(() => {});
}
