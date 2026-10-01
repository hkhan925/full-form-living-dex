// The committed catalogues, loaded synchronously for tests.

import black2White2 from "../../data/catalog/black-2-white-2.json";
import blackWhite from "../../data/catalog/black-white.json";
import brilliantDiamondShiningPearl from "../../data/catalog/brilliant-diamond-shining-pearl.json";
import diamondPearl from "../../data/catalog/diamond-pearl.json";
import emerald from "../../data/catalog/emerald.json";
import fireredLeafgreen from "../../data/catalog/firered-leafgreen.json";
import goldSilverCrystal from "../../data/catalog/gold-silver-crystal.json";
import heartgoldSoulsilver from "../../data/catalog/heartgold-soulsilver.json";
import home from "../../data/catalog/home.json";
import legendsArceus from "../../data/catalog/legends-arceus.json";
import legendsZa from "../../data/catalog/legends-za.json";
import letsGo from "../../data/catalog/lets-go.json";
import omegaRubyAlphaSapphire from "../../data/catalog/omega-ruby-alpha-sapphire.json";
import platinum from "../../data/catalog/platinum.json";
import redBlueYellow from "../../data/catalog/red-blue-yellow.json";
import rubySapphire from "../../data/catalog/ruby-sapphire.json";
import scarletViolet from "../../data/catalog/scarlet-violet.json";
import sunMoon from "../../data/catalog/sun-moon.json";
import swordShield from "../../data/catalog/sword-shield.json";
import ultraSunUltraMoon from "../../data/catalog/ultra-sun-ultra-moon.json";
import xY from "../../data/catalog/x-y.json";
import type { Catalog, Entry, GameId } from "./catalog";

export const CATALOGS: Record<GameId, Catalog> = {
  "legends-za": legendsZa as Catalog,
  "scarlet-violet": scarletViolet as Catalog,
  "sword-shield": swordShield as Catalog,
  "legends-arceus": legendsArceus as Catalog,
  "brilliant-diamond-shining-pearl": brilliantDiamondShiningPearl as Catalog,
  "lets-go": letsGo as Catalog,
  "ultra-sun-ultra-moon": ultraSunUltraMoon as Catalog,
  "sun-moon": sunMoon as Catalog,
  "omega-ruby-alpha-sapphire": omegaRubyAlphaSapphire as Catalog,
  "x-y": xY as Catalog,
  "black-2-white-2": black2White2 as Catalog,
  "black-white": blackWhite as Catalog,
  "heartgold-soulsilver": heartgoldSoulsilver as Catalog,
  platinum: platinum as Catalog,
  "diamond-pearl": diamondPearl as Catalog,
  emerald: emerald as Catalog,
  "firered-leafgreen": fireredLeafgreen as Catalog,
  "ruby-sapphire": rubySapphire as Catalog,
  "gold-silver-crystal": goldSilverCrystal as Catalog,
  "red-blue-yellow": redBlueYellow as Catalog,
  home: home as Catalog,
};

export const GAME_IDS = Object.keys(CATALOGS) as GameId[];

export const entriesOf = (catalog: Catalog): Entry[] => catalog.sections.flatMap((s) => s.entries);
