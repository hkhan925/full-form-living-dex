import {
  boxSizeOf,
  type Catalog,
  type CatalogSection,
  type Entry,
  type GameId,
  type ReduceLevel,
} from "./catalog";

/** A player's choices for one game. Stored per game, so keep the shape stable. */
export interface Settings {
  legendary_forms: "one" | "all";
  gender_differences: boolean;
  dlc_repeats: boolean;
  appendix: boolean;
  national_dex: boolean;
  outside_help: boolean;
  gifts: boolean;
  undexed: boolean;
  undexed_legendaries: boolean;
  /** Missing species mean "all". */
  reduce: Record<string, ReduceLevel>;
}

export const defaultSettings = (): Settings => ({
  legendary_forms: "one",
  gender_differences: true,
  dlc_repeats: true,
  appendix: true,
  national_dex: false,
  outside_help: true,
  gifts: false,
  undexed: false,
  undexed_legendaries: false,
  reduce: {},
});

export function isDefault(s: Settings): boolean {
  const d = defaultSettings();
  return (
    s.legendary_forms === d.legendary_forms &&
    s.gender_differences === d.gender_differences &&
    s.dlc_repeats === d.dlc_repeats &&
    s.appendix === d.appendix &&
    s.national_dex === d.national_dex &&
    s.outside_help === d.outside_help &&
    s.gifts === d.gifts &&
    s.undexed === d.undexed &&
    s.undexed_legendaries === d.undexed_legendaries &&
    Object.values(s.reduce).every((level) => level === "all")
  );
}

const REDUCE_RANK: Record<ReduceLevel, number> = { one: 0, reduced: 1, all: 2 };

/** Whether an entry takes a slot under these settings. */
export function includes(entry: Entry, s: Settings): boolean {
  if (entry.appendix && !s.appendix) return false;
  if (entry.legendary_alt && s.legendary_forms !== "all") return false;
  if (entry.gender === "F" && !s.gender_differences) return false;
  if (entry.repeat && !s.dlc_repeats) return false;
  if (entry.outside && !s.outside_help) return false;
  if (entry.gift && !s.gifts) return false;
  if (entry.undexed && !s.undexed) return false;
  if (entry.undexed_legendary && !s.undexed_legendaries) return false;
  if (entry.reducible) {
    const level = s.reduce[entry.reducible] ?? "all";
    if ((entry.reduce_rank ?? 0) > REDUCE_RANK[level]) return false;
  }
  return true;
}

/** The national dex, where a game has one, stands in for all its other dexes. */
export function sectionsOf(catalog: Catalog, s: Pick<Settings, "national_dex">): CatalogSection[] {
  if (!catalog.sections.some((sec) => sec.national)) return catalog.sections;
  return catalog.sections.filter((sec) => Boolean(sec.national) === s.national_dex);
}

export const BOX_SIZE = 30;

export const boxOf = (position: number, size = BOX_SIZE) => Math.floor((position - 1) / size) + 1;
export const slotOf = (position: number, size = BOX_SIZE) => ((position - 1) % size) + 1;

export interface PlacedEntry extends Entry {
  dex: string;
  position: number;
  box: number;
  slot: number;
}

export interface Section {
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
  game: GameId;
  sections: Section[];
  entries: PlacedEntry[];
  /** The last box anything reaches. */
  boxes: number;
  /** Slots in one box: 30, or 20 in Generations I and II. */
  box_size: number;
}

/**
 * Number the included entries into boxes. Each dex opens on a fresh box.
 */
export function computeLayout(catalog: Catalog, s: Settings): Layout {
  const entries: PlacedEntry[] = [];
  const sections: Section[] = [];
  const size = boxSizeOf(catalog.game);
  const box = (position: number) => boxOf(position, size);
  const slot = (position: number) => slotOf(position, size);
  let cursor = 0;

  for (const { dex, label, entries: candidates } of sectionsOf(catalog, s)) {
    const start = cursor + 1;
    for (const entry of candidates) {
      if (!includes(entry, s)) continue;
      cursor += 1;
      entries.push({ ...entry, dex, position: cursor, box: box(cursor), slot: slot(cursor) });
    }
    const count = cursor - start + 1;
    sections.push({
      dex,
      label,
      entries: count,
      start_position: start,
      start_box: box(start),
      start_slot: slot(start),
      end_position: cursor,
      end_box: count ? box(cursor) : box(start),
      end_slot: count ? slot(cursor) : 0,
    });
    cursor = Math.ceil(cursor / size) * size;
  }

  const last = sections[sections.length - 1];
  return {
    game: catalog.game,
    sections,
    entries,
    boxes: Math.max(1, last?.end_box ?? 1),
    box_size: size,
  };
}

/** Every entry in one box, keyed by slot. */
export function boxContents(layout: Layout, box: number) {
  const map = new Map<number, PlacedEntry>();
  for (const entry of layout.entries) if (entry.box === box) map.set(entry.slot, entry);
  return map;
}

/** The dex a box belongs to; undefined only when the layout is empty. */
export const sectionOf = (layout: Layout, box: number) =>
  layout.sections.find((s) => s.entries > 0 && box >= s.start_box && box <= s.end_box);

/**
 * The box's dex and the numbers it holds, "Paldea 031–058", to name the box
 * in the game.
 */
export function boxLabel(layout: Layout, box: number): string | undefined {
  const section = sectionOf(layout, box);
  if (!section) return undefined;
  return [section.label, dexRange(layout, box)].filter(Boolean).join(" ");
}

/** The numbers a box holds, "031–058". Unnumbered and appendix entries (kept
 * after the sequence) don't widen it. */
export function dexRange(layout: Layout, box: number): string | undefined {
  const numbers = layout.entries
    .filter((e) => e.box === box && e.dex_no != null && !e.appendix)
    .map((e) => e.dex_no as number);
  if (!numbers.length) return undefined;
  const lo = Math.min(...numbers);
  const hi = Math.max(...numbers);
  const pad = (n: number) => String(n).padStart(3, "0");
  return `${pad(lo)}${hi === lo ? "" : `–${pad(hi)}`}`;
}

/** Every slot the same species holds in the same dex. */
export const runOf = (layout: Layout, entry: PlacedEntry) =>
  layout.entries.filter((e) => e.dex === entry.dex && e.species === entry.species);

/** 6 wide, as the games and HOME on Switch draw a box. */
export const BOX_WIDTH = 6;

export const gridCoords = (slot: number) => ({
  row: Math.floor((slot - 1) / BOX_WIDTH) + 1,
  col: ((slot - 1) % BOX_WIDTH) + 1,
});

export const slotAt = (row: number, col: number) => (row - 1) * BOX_WIDTH + col;
