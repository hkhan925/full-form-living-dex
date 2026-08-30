import type { Catalog, GameId } from "./types";

/**
 * Catalogues are imported straight from ../data/catalog rather than copied into
 * public/ - one copy of the data, so a rebuild can never leave the UI stale.
 * The glob gives per-game code splitting, so only the selected game loads.
 */
const modules = import.meta.glob<{ default: Catalog }>(
  "../../data/catalog/*.json",
);

const cache = new Map<GameId, Catalog>();

export async function loadCatalog(game: GameId): Promise<Catalog> {
  const cached = cache.get(game);
  if (cached) return cached;

  const loader = modules[`../../data/catalog/${game}.json`];
  if (!loader) throw new Error(`No catalogue for "${game}"`);

  const catalog = (await loader()).default;
  cache.set(game, catalog);
  return catalog;
}
