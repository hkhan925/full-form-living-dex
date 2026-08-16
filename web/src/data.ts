import type { GameId, Layout } from "./types";

/**
 * Layouts are imported straight from ../data/layouts rather than copied into
 * public/ - one copy of the data, so a rebuild can never leave the UI stale.
 * The glob gives per-game code splitting, so only the selected game loads.
 */
const modules = import.meta.glob<{ default: Layout }>(
  "../../data/layouts/*.json",
);

const cache = new Map<GameId, Layout>();

export async function loadLayout(game: GameId): Promise<Layout> {
  const cached = cache.get(game);
  if (cached) return cached;

  const loader = modules[`../../data/layouts/${game}.json`];
  if (!loader) throw new Error(`No layout file for "${game}"`);

  const layout = (await loader()).default;
  cache.set(game, layout);
  return layout;
}
