// The committed catalogues, loaded synchronously for tests.

import brilliantDiamondShiningPearl from "../../data/catalog/brilliant-diamond-shining-pearl.json";
import fireredLeafgreen from "../../data/catalog/firered-leafgreen.json";
import home from "../../data/catalog/home.json";
import legendsArceus from "../../data/catalog/legends-arceus.json";
import legendsZa from "../../data/catalog/legends-za.json";
import letsGo from "../../data/catalog/lets-go.json";
import rubySapphire from "../../data/catalog/ruby-sapphire.json";
import scarletViolet from "../../data/catalog/scarlet-violet.json";
import swordShield from "../../data/catalog/sword-shield.json";
import type { Catalog, Entry, GameId } from "./catalog";

export const CATALOGS: Record<GameId, Catalog> = {
  "legends-za": legendsZa as Catalog,
  "scarlet-violet": scarletViolet as Catalog,
  "sword-shield": swordShield as Catalog,
  "legends-arceus": legendsArceus as Catalog,
  "brilliant-diamond-shining-pearl": brilliantDiamondShiningPearl as Catalog,
  "lets-go": letsGo as Catalog,
  "firered-leafgreen": fireredLeafgreen as Catalog,
  "ruby-sapphire": rubySapphire as Catalog,
  home: home as Catalog,
};

export const GAME_IDS = Object.keys(CATALOGS) as GameId[];

export const entriesOf = (catalog: Catalog): Entry[] => catalog.sections.flatMap((s) => s.entries);
