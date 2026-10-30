/**
 * The catalogues in data/catalog, written by `livingdex build`. Each is every
 * entry a game could put in a box, in box order; settings decide which take a
 * slot (layout.ts).
 */

export type Gender = "M" | "F";

/** Ways a game gives a form; `change` is a form the Pokémon switches to in the game. */
export type How = "wild" | "raid" | "gift" | "trade" | "evolve" | "breed" | "change";

export interface Entry {
  /**
   * What the entry is, the same across settings and rebuilds: the form, ":m"
   * or ":f" where the sex is a flag, and "@<dex>" on a repeat. A national
   * section shares ids with the dexes it replaces.
   */
  id: string;
  species: string;
  form: string;
  /** Set where the sexes are one form with a flag. See genderOf in format.ts. */
  gender: Gender | null;
  species_name: string;
  display_name: string;
  /** Under web/sprites, e.g. "/sprites/other-official-artwork-722.webp"; src/sprites.ts
   * resolves it. */
  sprite: string;
  /** The same picture shiny, under /sprites/shiny/. Fetched only while shown. The
   * usual picture for a form that is `never_shiny`. */
  shiny: string;
  /** Null for a species no dex of the game numbers (`undexed`). */
  dex_no: number | null;
  /** A legendary's second and later forms. */
  legendary_alt?: true;
  /** Storable, but kept after the numbered sequence (Eternal Flower Floette). */
  appendix?: true;
  /** Held by the game, but only with outside help: HOME, an event, or breeding from one. */
  outside?: true;
  /** How the game itself gives this form, where its encounter tables say. */
  how?: How[];
  /** No legal shiny exists for what this game's save can hold. */
  never_shiny?: true;
  /** Only ever given at an event (Pikachu's caps in HOME). */
  gift?: true;
  /** No dex of the game numbers it; placed after its evolution family. */
  undexed?: true;
  /** A legendary no dex places; kept after the game's last numbered slot. */
  undexed_legendary?: true;
  /** The species already appeared in an earlier dex of this game. */
  repeat?: true;
  /**
   * For a species whose sexes look different, both looks, male first: the
   * entry's id and what sets that look apart ("Longer antennae").
   */
  sexes?: Look[];
  /** For forms that look alike from the front (Sinistea's), every such form. */
  forms?: Look[];
  /** A large form set the player can dial down, and this entry's rank in it. */
  reducible?: string;
  reduce_rank?: number;
}

export interface Look {
  id: string;
  note: string;
  /** The HOME back view, cropped to the difference, where the front hides it. */
  picture?: string;
  /** Height beside the tallest of the forms, for forms that differ in size. */
  scale?: number;
}

export interface CatalogSection {
  dex: string;
  label: string;
  /** Replaces the game's other dexes when the national dex setting is on. */
  national?: true;
  entries: Entry[];
}

export type ReduceLevel = "one" | "reduced" | "all";

export interface Catalog {
  game: GameId;
  /** Each reducible set in this game, with its levels from fewest to all. */
  reducible: Record<string, ReduceLevel[]>;
  sections: CatalogSection[];
}

export type GameId =
  | "home"
  | "legends-za"
  | "scarlet-violet"
  | "sword-shield"
  | "legends-arceus"
  | "brilliant-diamond-shining-pearl"
  | "lets-go"
  | "ultra-sun-ultra-moon"
  | "sun-moon"
  | "omega-ruby-alpha-sapphire"
  | "x-y"
  | "black-2-white-2"
  | "black-white"
  | "heartgold-soulsilver"
  | "platinum"
  | "diamond-pearl"
  | "emerald"
  | "firered-leafgreen"
  | "ruby-sapphire"
  | "gold-silver-crystal"
  | "red-blue-yellow";

export interface Game {
  id: GameId;
  name: string;
  /** Roman numeral; the game sheet groups by it. HOME has none and sits on its own. */
  generation?: string;
  /** One colour token per version, in the order `name` lists them. */
  versions: string[];
  /** Slots in one PC box, where it isn't 30. */
  box_size?: number;
}

/** Newest first, the order the game sheet shows them in. */
export const GAMES: Game[] = [
  {
    id: "home",
    name: "Pokémon HOME",
    versions: ["home"],
  },
  {
    id: "legends-za",
    name: "Legends Z-A",
    generation: "IX",
    versions: ["za"],
  },
  {
    id: "scarlet-violet",
    name: "Scarlet / Violet",
    generation: "IX",
    versions: ["scarlet", "violet"],
  },
  {
    id: "sword-shield",
    name: "Sword / Shield",
    generation: "VIII",
    versions: ["sword", "shield"],
  },
  {
    id: "legends-arceus",
    name: "Legends Arceus",
    generation: "VIII",
    versions: ["arceus"],
  },
  {
    id: "brilliant-diamond-shining-pearl",
    name: "Brilliant Diamond / Shining Pearl",
    generation: "VIII",
    versions: ["diamond", "pearl"],
  },
  {
    id: "lets-go",
    name: "Let's Go Pikachu / Eevee",
    generation: "VII",
    versions: ["pikachu", "eevee"],
  },
  {
    id: "ultra-sun-ultra-moon",
    name: "Ultra Sun / Ultra Moon",
    generation: "VII",
    versions: ["ultra-sun", "ultra-moon"],
  },
  {
    id: "sun-moon",
    name: "Sun / Moon",
    generation: "VII",
    versions: ["sun", "moon"],
  },
  {
    id: "omega-ruby-alpha-sapphire",
    name: "Omega Ruby / Alpha Sapphire",
    generation: "VI",
    versions: ["omega-ruby", "alpha-sapphire"],
  },
  {
    id: "x-y",
    name: "X / Y",
    generation: "VI",
    versions: ["x", "y"],
  },
  {
    id: "black-2-white-2",
    name: "Black 2 / White 2",
    generation: "V",
    versions: ["black-2", "white-2"],
  },
  {
    id: "black-white",
    name: "Black / White",
    generation: "V",
    versions: ["black", "white"],
  },
  {
    id: "heartgold-soulsilver",
    name: "HeartGold / SoulSilver",
    generation: "IV",
    versions: ["heartgold", "soulsilver"],
  },
  {
    id: "platinum",
    name: "Platinum",
    generation: "IV",
    versions: ["platinum"],
  },
  {
    id: "diamond-pearl",
    name: "Diamond / Pearl",
    generation: "IV",
    versions: ["diamond", "pearl"],
  },
  {
    id: "emerald",
    name: "Emerald",
    generation: "III",
    versions: ["emerald"],
  },
  {
    id: "firered-leafgreen",
    name: "FireRed / LeafGreen",
    generation: "III",
    versions: ["firered", "leafgreen"],
  },
  {
    id: "ruby-sapphire",
    name: "Ruby / Sapphire",
    generation: "III",
    versions: ["ruby", "sapphire"],
  },
  {
    id: "gold-silver-crystal",
    name: "Gold / Silver / Crystal",
    generation: "II",
    versions: ["gold", "silver", "crystal"],
    box_size: 20,
  },
  {
    id: "red-blue-yellow",
    name: "Red / Blue / Yellow",
    generation: "I",
    versions: ["red", "blue", "yellow"],
    box_size: 20,
  },
];

export const boxSizeOf = (game: GameId) => GAMES.find((g) => g.id === game)?.box_size ?? 30;

// One lazily loaded chunk per game.
const modules = import.meta.glob<{ default: Catalog }>("../../data/catalog/*.json");

export async function loadCatalog(game: GameId): Promise<Catalog> {
  return (await modules[`../../data/catalog/${game}.json`]()).default;
}
