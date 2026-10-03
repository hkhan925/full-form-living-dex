import type { Catalog, GameId } from "./catalog";
import { BOX_WIDTH, boxLabel, gridCoords, type Layout, type PlacedEntry, slotAt } from "./layout";

/** What the player is looking at, and how the parts of the screen agree on it.
 * Settings and theme are stored preferences and live in `storage.ts`. */
export interface AppState {
  game: GameId;
  /** The last catalogue loaded; still the previous game's while the next loads. */
  catalog: Catalog | null;
  box: number;
  /** The slot tapped or picked from the panel. */
  focused: PlacedEntry | null;
  /** The slot the keyboard is on in the box: the grid's one tab stop. */
  cursor: number;
  query: string;
  /** A search is awake while it drives the panel, highlight and rail. Tapping a
   * slot puts it to sleep (the text stays); focusing the field wakes it. */
  awake: boolean;
  dialog: "games" | "settings" | "help" | null;
  /** One box at a time, or every box drawn small. */
  view: "box" | "dex";
  /** On a phone, whichever of the box or panel just changed off screen. */
  scrollTo: "stage" | "panel" | null;
  /** Read by screen readers through the live region. */
  spoken: string;
}

export type Action =
  | { type: "openGames" }
  | { type: "toggleSettings" }
  | { type: "toggleHelp" }
  | { type: "closeDialog" }
  | { type: "toggleDex" }
  | { type: "pickGame"; game: GameId }
  /** From the panel, when a search found nothing here but found it in that game. */
  | { type: "searchIn"; game: GameId }
  | { type: "catalogLoaded"; catalog: Catalog }
  | { type: "type"; query: string }
  | { type: "wakeSearch" }
  | { type: "sleepSearch" }
  | { type: "clearSearch" }
  /** A new query, or the same query against a new layout, found its first hit here. */
  | { type: "showHit"; box: number }
  /** Settings changed how many boxes the dex fills. */
  | { type: "fitBoxes"; boxes: number }
  | { type: "goToBox"; box: number; layout: Layout }
  | { type: "stepBox"; delta: number; layout: Layout }
  /** From the panel, so the box it changes may be scrolled away above it. */
  | { type: "selectBox"; box: number; layout: Layout }
  | { type: "selectEntry"; entry: PlacedEntry; layout: Layout }
  /** A slot in the box, or null for an empty one. */
  | { type: "tapSlot"; entry: PlacedEntry | null }
  /** A slot in the box took focus. */
  | { type: "pointAt"; slot: number }
  /** An arrow key in the box. Off its side edge, the cursor carries into the next box. */
  | { type: "moveCursor"; dx: number; dy: number; layout: Layout }
  | { type: "revealed" }
  | { type: "announce"; text: string };

export const initialState = (): AppState => ({
  game: "legends-za",
  catalog: null,
  box: 1,
  focused: null,
  cursor: 1,
  query: "",
  awake: true,
  dialog: null,
  view: "box",
  scrollTo: null,
  spoken: "",
});

/** Moves to a box and says so, if it is not already on screen. */
function showBox(state: AppState, box: number, layout: Layout): AppState {
  if (box === state.box) return state;
  const spoken = [`Box ${box}`, boxLabel(layout, box)].filter(Boolean).join(", ");
  return { ...state, box, spoken };
}

export function reduce(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "openGames":
      return { ...state, dialog: "games" };
    case "toggleSettings":
      return { ...state, dialog: state.dialog === "settings" ? null : "settings" };
    case "toggleHelp":
      return { ...state, dialog: state.dialog === "help" ? null : "help" };
    case "closeDialog":
      return { ...state, dialog: null };
    case "toggleDex":
      return { ...state, view: state.view === "dex" ? "box" : "dex" };
    case "pickGame":
      return { ...state, dialog: null, awake: true, game: action.game };
    // The query stays, so the new game's search jumps to it.
    case "searchIn":
      return { ...state, awake: true, game: action.game, scrollTo: "stage" };
    case "catalogLoaded":
      return { ...state, catalog: action.catalog, box: 1, focused: null, cursor: 1 };

    // A search with text takes over the panel, so the slot tapped before it lets go.
    case "type":
      return {
        ...state,
        query: action.query,
        awake: true,
        focused: action.query.trim() ? null : state.focused,
      };
    case "wakeSearch":
      return { ...state, awake: true, focused: state.query.trim() ? null : state.focused };
    case "sleepSearch":
      return { ...state, awake: false };
    case "clearSearch":
      return { ...state, query: "", awake: true };
    case "showHit":
      return { ...state, box: action.box, focused: null };

    case "fitBoxes":
      return state.box > action.boxes ? { ...state, box: action.boxes } : state;
    case "goToBox":
      return showBox({ ...state, focused: null, view: "box" }, action.box, action.layout);
    case "stepBox": {
      const box = Math.min(action.layout.boxes, Math.max(1, state.box + action.delta));
      return showBox({ ...state, focused: null }, box, action.layout);
    }
    case "selectBox":
      return showBox(
        { ...state, focused: null, view: "box", scrollTo: "stage" },
        action.box,
        action.layout,
      );
    case "selectEntry":
      return showBox(
        {
          ...state,
          focused: action.entry,
          cursor: action.entry.slot,
          view: "box",
          scrollTo: "stage",
        },
        action.entry.box,
        action.layout,
      );
    // Tapping a filled slot puts the search to sleep.
    case "tapSlot":
      return action.entry
        ? {
            ...state,
            focused: action.entry,
            cursor: action.entry.slot,
            awake: false,
            scrollTo: "panel",
          }
        : { ...state, focused: null };

    case "pointAt":
      return action.slot === state.cursor ? state : { ...state, cursor: action.slot };
    case "moveCursor": {
      const size = action.layout.box_size;
      const { row, col } = gridCoords(state.cursor);
      let down = Math.min(Math.ceil(size / BOX_WIDTH), Math.max(1, row + action.dy));
      // A 20-slot box ends on a short row, which only its first columns reach.
      if (slotAt(down, col) > size) down = row;
      const width = Math.min(BOX_WIDTH, size - (down - 1) * BOX_WIDTH);
      const across = col + action.dx;
      if (across >= 1 && across <= width) {
        return { ...state, cursor: slotAt(down, across) };
      }
      const box = state.box + Math.sign(action.dx);
      if (box < 1 || box > action.layout.boxes) return state;
      const cursor = slotAt(down, across < 1 ? width : 1);
      return showBox({ ...state, focused: null, cursor }, box, action.layout);
    }

    case "revealed":
      return state.scrollTo ? { ...state, scrollTo: null } : state;
    case "announce":
      return { ...state, spoken: action.text };
  }
}
