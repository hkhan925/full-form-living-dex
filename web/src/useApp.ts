import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { GAMES, type GameId, loadCatalog } from "./catalog";
import { progress } from "./caught";
import { spokenResult } from "./components/ResultPanel";
import { spokenName } from "./format";
import { computeLayout, type PlacedEntry } from "./layout";
import { offlineShiny, startOffline } from "./offline";
import { optionsFor } from "./options";
import { preloadBoxes } from "./preload";
import { reveal } from "./reveal";
import { type Elsewhere, search, searchElsewhere } from "./search";
import { initialState, reduce } from "./state";
import { useSaves, useTheme } from "./storage";
import { useBoxNavigation } from "./useBoxNavigation";
import { useShortcuts } from "./useShortcuts";

/** The app's state, what follows from it, and the effects that keep the page
 * in step with it. The rules for how the state changes are in `state.ts`. */
export function useApp() {
  const [state, dispatch] = useReducer(reduce, undefined, initialState);
  const { game: gameId, catalog, box, query, awake, dialog, view, scrollTo } = state;
  const [theme, setTheme] = useTheme();
  const {
    loaded,
    settings,
    setSettings,
    tracking,
    setTracking,
    shiny,
    setShiny,
    caught,
    toggleCaught,
    settingsIn,
  } = useSaves(gameId);
  // State rather than a ref, so the wheel binding follows the box when a game
  // switch replaces it.
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  const searchField = useRef<HTMLInputElement>(null);

  const game = GAMES.find((g) => g.id === gameId)!;
  // Nothing that depends on the saves is drawn before they first arrive.
  const loading = catalog?.game !== gameId || !loaded;

  useEffect(() => {
    let live = true;
    loadCatalog(gameId).then((c) => {
      if (live) dispatch({ type: "catalogLoaded", catalog: c });
    });
    return () => {
      live = false;
    };
  }, [gameId]);

  const layout = useMemo(
    () => (catalog && !loading ? computeLayout(catalog, settings) : null),
    [catalog, loading, settings],
  );
  const options = useMemo(
    () =>
      catalog && !loading
        ? optionsFor(catalog, {
            national_dex: settings.national_dex,
            outside_help: settings.outside_help,
            undexed: settings.undexed,
            undexed_legendaries: settings.undexed_legendaries,
            legendary_forms: settings.legendary_forms,
          })
        : null,
    [
      catalog,
      loading,
      settings.national_dex,
      settings.outside_help,
      settings.undexed,
      settings.undexed_legendaries,
      settings.legendary_forms,
    ],
  );
  const tracked = useMemo(
    () => (layout && tracking.on ? progress(layout, caught) : null),
    [layout, tracking.on, caught],
  );
  const results = useMemo(() => (layout ? search(layout, query) : null), [layout, query]);

  // A search that finds nothing here looks in the other games, loading their
  // catalogues the first time it does.
  const missing = results?.groups.length === 0;
  const [elsewhereFor, setElsewhereFor] = useState<{ key: string; list: Elsewhere[] } | null>(null);
  const elsewhereKey = `${gameId}:${query}`;
  useEffect(() => {
    if (!missing) return;
    let live = true;
    const others = GAMES.filter((g) => g.id !== gameId);
    Promise.all(others.map((g) => loadCatalog(g.id))).then((catalogs) => {
      if (live) {
        const list = searchElsewhere(query, catalogs, settingsIn);
        setElsewhereFor({ key: `${gameId}:${query}`, list });
      }
    });
    return () => {
      live = false;
    };
  }, [missing, gameId, query, settingsIn]);
  const elsewhere = missing && elsewhereFor?.key === elsewhereKey ? elsewhereFor.list : null;

  // Announced once typing pauses, not per keystroke.
  useEffect(() => {
    if (!results) return;
    const timer = setTimeout(
      () => dispatch({ type: "announce", text: spokenResult(results, game.name, elsewhere) }),
      700,
    );
    return () => clearTimeout(timer);
  }, [results, game.name, elsewhere]);

  // Waits for the layout: after a switch of game the box is not drawn until it loads.
  useEffect(() => {
    if (!scrollTo || !layout) return;
    reveal(scrollTo === "stage" ? stage : panel);
    dispatch({ type: "revealed" });
  }, [scrollTo, layout, stage, panel]);

  const found = awake ? results : null;
  const hitEntries = useMemo(() => found?.groups.flatMap((g) => g.entries) ?? [], [found]);
  const hit = useMemo(
    () => (hitEntries.length ? new Set(hitEntries.map((e) => e.position)) : null),
    [hitEntries],
  );
  const runBoxes = useMemo(() => new Set(hitEntries.map((e) => e.box)), [hitEntries]);

  // A new query jumps to its first hit. Waking or clearing a search does not.
  useEffect(() => {
    const first = results?.groups[0];
    if (first) dispatch({ type: "showHit", box: first.entries[0].box });
  }, [results]);

  // Settings can shrink the dex past the box on screen.
  const boxes = layout?.boxes ?? 1;
  useEffect(() => dispatch({ type: "fitBoxes", boxes }), [boxes]);

  // The boxes either side load ahead of paging. The first time this settles,
  // the box on screen is drawn and the offline download can start.
  useEffect(() => {
    if (layout) preloadBoxes(layout, box, shiny).then(startOffline);
  }, [layout, box, shiny]);
  // Before the saves arrive shiny reads as off, which would drop the cached sprites.
  useEffect(() => {
    if (loaded) offlineShiny(shiny);
  }, [loaded, shiny]);

  // Actions that need the layout are no-ops before it exists.
  const actions = useMemo(
    () => ({
      openGames: () => dispatch({ type: "openGames" }),
      toggleSettings: () => dispatch({ type: "toggleSettings" }),
      toggleHelp: () => dispatch({ type: "toggleHelp" }),
      closeDialog: () => dispatch({ type: "closeDialog" }),
      toggleDex: () => dispatch({ type: "toggleDex" }),
      pickGame: (game: GameId) => dispatch({ type: "pickGame", game }),
      searchIn: (game: GameId) => dispatch({ type: "searchIn", game }),
      type: (query: string) => dispatch({ type: "type", query }),
      wakeSearch: () => dispatch({ type: "wakeSearch" }),
      sleepSearch: () => dispatch({ type: "sleepSearch" }),
      clearSearch: () => dispatch({ type: "clearSearch" }),
      tapSlot: (entry: PlacedEntry | null) => dispatch({ type: "tapSlot", entry }),
      pointAt: (slot: number) => dispatch({ type: "pointAt", slot }),
      moveCursor: (dx: number, dy: number) =>
        layout && dispatch({ type: "moveCursor", dx, dy, layout }),
      goToBox: (box: number) => layout && dispatch({ type: "goToBox", box, layout }),
      stepBox: (delta: number) => layout && dispatch({ type: "stepBox", delta, layout }),
      selectBox: (box: number) => layout && dispatch({ type: "selectBox", box, layout }),
      selectEntry: (entry: PlacedEntry) =>
        layout && dispatch({ type: "selectEntry", entry, layout }),
    }),
    [layout],
  );

  const markCaught = (entry: PlacedEntry) => {
    toggleCaught(entry.id);
    const name = spokenName(entry.display_name);
    const text = caught.has(entry.id) ? `${name}, not caught` : `${name}, caught`;
    dispatch({ type: "announce", text });
  };

  useBoxNavigation({
    stage,
    paused: dialog !== null || !layout || view === "dex",
    step: actions.stepBox,
  });
  useShortcuts({
    search: searchField,
    paused: dialog !== null,
    openGames: actions.openGames,
    toggleSettings: actions.toggleSettings,
    toggleHelp: actions.toggleHelp,
    toggleDex: actions.toggleDex,
  });

  return {
    state,
    actions,
    game,
    loading,
    loaded,
    layout,
    options,
    found,
    elsewhere,
    hit,
    runBoxes,
    settings,
    setSettings,
    tracking,
    setTracking,
    shiny,
    setShiny,
    caught: tracking.on ? caught : null,
    tracked,
    markCaught,
    theme,
    setTheme,
    setStage,
    panel,
    setPanel,
    searchField,
  };
}
