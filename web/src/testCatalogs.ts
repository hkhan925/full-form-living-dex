// The committed catalogues, loaded synchronously for tests.
import type { Catalog, Entry, GameId } from "./catalog";

import legendsArceus from "../../data/catalog/legends-arceus.json";
import legendsZa from "../../data/catalog/legends-za.json";
import scarletViolet from "../../data/catalog/scarlet-violet.json";
import swordShield from "../../data/catalog/sword-shield.json";

export const CATALOGS: Record<GameId, Catalog> = {
  "legends-za": legendsZa as Catalog,
  "scarlet-violet": scarletViolet as Catalog,
  "sword-shield": swordShield as Catalog,
  "legends-arceus": legendsArceus as Catalog,
};

export const GAME_IDS = Object.keys(CATALOGS) as GameId[];

export const entriesOf = (catalog: Catalog): Entry[] =>
  catalog.sections.flatMap((s) => s.entries);
