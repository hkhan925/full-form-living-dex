/** Mirrors the layout contract documented in the repo README. */

export type SpriteTier = "artwork" | "home" | "pixel";

export interface Entry {
  species: string;
  variety: string;
  form: string;
  gender: "M" | "F" | null;
  display_name: string;
  /** Local path under /sprites, written by scripts/fetch_sprites.py. */
  sprite_url: string;
  /** Upstream URL the local copy came from; used as a render fallback. */
  sprite_source?: string;
  sprite_tier: SpriteTier;
  dex: string;
  dex_no: number;
  position: number;
  box: number;
  slot: number;
}

export interface Section {
  dex: string;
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
  offset_boxes: number;
  box_size: number;
  sections: Section[];
  total_entries: number;
  entries: Entry[];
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
    note: "Computed but unverified. Assumes Urshifu takes a single slot.",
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
