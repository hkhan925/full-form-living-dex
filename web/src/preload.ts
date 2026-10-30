import { boxContents, type Layout } from "./layout";
import { loadSprites, spriteUrl } from "./sprites";

// The last call's images, held so the browser keeps them decoded.
let held: HTMLImageElement[] = [];

/**
 * Loads the sprite buckets of a box and of the boxes either side, then decodes
 * those sprites, so paging shows pictures that are ready rather than swapping in
 * 30 at once. Resolves when every one has loaded or failed.
 */
export async function preloadBoxes(layout: Layout, box: number, shiny: boolean): Promise<void> {
  const paths = new Set<string>();
  // The box on screen first, so it decodes first.
  for (const b of [box, box + 1, box - 1]) {
    if (b < 1 || b > layout.boxes) continue;
    for (const entry of boxContents(layout, b).values())
      paths.add(shiny ? entry.shiny : entry.sprite);
  }
  await loadSprites(paths);
  held = [...paths].flatMap((path) => {
    const url = spriteUrl(path);
    if (!url) return [];
    const img = new Image();
    img.src = url;
    return [img];
  });
  // jsdom has no decode.
  await Promise.all(held.map((img) => img.decode?.().catch(() => {})));
}
