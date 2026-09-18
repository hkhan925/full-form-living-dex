/** Mirrors the catalogue contract documented in the repo README. */

export type SpriteTier = "artwork" | "home" | "pixel";

/**
 * A candidate slot, not a confirmed one. The catalogue carries everything a
 * setting could switch on; positions are derived, never stored, because they
 * depend on which entries are included.
 */
export interface Entry {
  species: string;
  variety: string;
  form: string;
  gender: "M" | "F" | null;
  /** The species as the games spell it: "Flabébé", not the slug's "Flabebe". */
  species_name: string;
  display_name: string;
  /** Local path under /sprites, written by scripts/fetch_sprites.py. */
  sprite_url: string;
  /** Upstream URL the local copy came from; used as a render fallback. */
  sprite_source?: string;
  sprite_tier: SpriteTier;
  dex: string;
  dex_no: number;

  // Selection tags
  legendary_alt: boolean;
  appendix: boolean;
  reducible: string | null;
  reduce_rank: number;
  repeat: boolean;
}

/** An entry once settings have placed it. */
export interface PlacedEntry extends Entry {
  position: number;
  box: number;
  slot: number;
}

export interface CatalogSection {
  dex: string;
  label: string;
  candidates: number;
}

export interface Catalog {
  game: string;
  box_size: number;
  sections: CatalogSection[];
  candidates: number;
  entries: Entry[];
}

export interface LaidOutSection {
  dex: string;
  label: string;
  entries: number;
  start_position: number;
  start_box: number;
  start_slot: number;
  end_position: number;
  end_box: number;
  end_slot: number;
}

export interface Layout {
  game: string;
  sections: LaidOutSection[];
  total_entries: number;
  entries: PlacedEntry[];
}

export type ReduceLevel = "one" | "reduced" | "all";

export interface Settings {
  legendary_forms: "one" | "all";
  gender_differences: boolean;
  dlc_repeats: boolean;
  appendix: boolean;
  reduce: Record<string, ReduceLevel>;
  offset_boxes: number;
}

export type GameId =
  | "sword-shield"
  | "scarlet-violet"
  | "legends-za"
  | "legends-arceus";

export interface GameMeta {
  id: GameId;
  name: string;
  /** Whether the layout has been checked against a physically built dex. */
  verified: boolean;
  note: string;
}

export const GAMES: GameMeta[] = [
  {
    id: "legends-za",
    name: "Legends Z-A",
    verified: true,
    note: "Verified slot-by-slot against a completed dex in Pokémon HOME.",
  },
  {
    id: "scarlet-violet",
    name: "Scarlet / Violet",
    verified: false,
    note: "Computed but unverified — no built dex has checked these positions.",
  },
  {
    id: "sword-shield",
    name: "Sword / Shield",
    verified: false,
    note: "Computed but unverified — no built dex has checked these positions.",
  },
  {
    id: "legends-arceus",
    name: "Legends Arceus",
    verified: false,
    note: "Computed but unverified — no built dex has checked these positions.",
  },
];

export const DEX_LABELS: Record<string, string> = {
  galar: "Galar",
  "isle-of-armor": "Isle of Armor",
  "crown-tundra": "Crown Tundra",
  paldea: "Paldea",
  kitakami: "Kitakami",
  blueberry: "Blueberry",
  "lumiose-city": "Lumiose",
  hyperspace: "Hyperspace",
  hisui: "Hisui",
};

/** Sets big enough that collecting all of them is a real decision. */
export const REDUCIBLE: { species: string; label: string; levels: ReduceLevel[] }[] = [
  { species: "alcremie", label: "Alcremie", levels: ["all", "reduced", "one"] },
  { species: "unown", label: "Unown", levels: ["all", "one"] },
  { species: "vivillon", label: "Vivillon", levels: ["all", "one"] },
];
