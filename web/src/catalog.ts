/**
 * The catalogues in data/catalog, written by `livingdex build`. Each is every
 * entry a game could put in a box, in box order; settings decide which take a
 * slot (layout.ts).
 */

export type Gender = "M" | "F";

export interface Entry {
  species: string;
  form: string;
  /** Set where the sexes are one form with a flag. See genderOf in format.ts. */
  gender: Gender | null;
  species_name: string;
  display_name: string;
  /** Under web/public, e.g. "/sprites/other-official-artwork-722.webp". */
  sprite: string;
  dex_no: number;
  /** A legendary's second and later forms. */
  legendary_alt?: true;
  /** Storable, but kept after the numbered sequence (Eternal Flower Floette). */
  appendix?: true;
  /** The species already appeared in an earlier dex of this game. */
  repeat?: true;
  /** A large form set the player can dial down, and this entry's rank in it. */
  reducible?: string;
  reduce_rank?: number;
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
  | "legends-za"
  | "scarlet-violet"
  | "sword-shield"
  | "legends-arceus"
  | "brilliant-diamond-shining-pearl"
  | "lets-go"
  | "firered-leafgreen"
  | "ruby-sapphire";

export const GAMES: { id: GameId; name: string; verified: boolean }[] = [
  { id: "legends-za", name: "Legends Z-A", verified: true },
  { id: "scarlet-violet", name: "Scarlet / Violet", verified: false },
  { id: "sword-shield", name: "Sword / Shield", verified: false },
  { id: "legends-arceus", name: "Legends Arceus", verified: false },
  { id: "brilliant-diamond-shining-pearl", name: "BD / SP", verified: false },
  { id: "lets-go", name: "Let's Go", verified: false },
  { id: "firered-leafgreen", name: "FR / LG", verified: false },
  { id: "ruby-sapphire", name: "Ruby / Sapphire", verified: false },
];

// One lazily loaded chunk per game.
const modules = import.meta.glob<{ default: Catalog }>("../../data/catalog/*.json");

export async function loadCatalog(game: GameId): Promise<Catalog> {
  return (await modules[`../../data/catalog/${game}.json`]()).default;
}
