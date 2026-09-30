import { useEffect, useMemo, useReducer, useState } from "react";
import { GAMES, type GameId, loadCatalog } from "./catalog";
import { progress } from "./caught";
import { spokenResult } from "./components/ResultPanel";
import { spokenName } from "./format";
import { computeLayout, type PlacedEntry } from "./layout";
import { startOffline } from "./offline";
import { optionsFor } from "./options";
import { preloadBoxes } from "./preload";
import { reveal } from "./reveal";
import { search } from "./search";
import { initialState, reduce } from "./state";
import { useCaught, useSettings, useTheme, useTracking } from "./storage";
import { useBoxNavigation } from "./useBoxNavigation";

/** The app's state, what follows from it, and the effects that keep the page
 * in step with it. The rules for how the state changes are in `state.ts`. */
export function useApp() {
  const [state, dispatch] = useReducer(reduce, undefined, initialState);
  const { game: gameId, catalog, box, query, awake, dialog, scrollTo } = state;
  const [theme, setTheme] = useTheme();
  const [settings, setSettings] = useSettings(gameId);
  const [tracking, setTracking] = useTracking();
  const [caught, toggleCaught] = useCaught(gameId);
  // State rather than a ref, so the wheel binding follows the box when a game
  // switch replaces it.
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);

  const game = GAMES.find((g) => g.id === gameId)!;
  const loading = catalog?.game !== gameId;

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
          })
        : null,
    [catalog, loading, settings.national_dex, settings.outside_help, settings.undexed],
  );
  const tracked = useMemo(
    () => (layout && tracking.on ? progress(layout, caught) : null),
    [layout, tracking.on, caught],
  );
  const results = useMemo(() => (layout ? search(layout, query) : null), [layout, query]);

  // Announced once typing pauses, not per keystroke.
  useEffect(() => {
    if (!results) return;
    const timer = setTimeout(
      () => dispatch({ type: "announce", text: spokenResult(results, game.name) }),
      700,
    );
    return () => clearTimeout(timer);
  }, [results, game.name]);

  useEffect(() => {
    if (!scrollTo) return;
    reveal(scrollTo === "stage" ? stage : panel);
    dispatch({ type: "revealed" });
  }, [scrollTo, stage, panel]);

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
    if (layout) preloadBoxes(layout, box).then(startOffline);
  }, [layout, box]);

  // Actions that need the layout are no-ops before it exists.
  const actions = useMemo(
    () => ({
      openGames: () => dispatch({ type: "openGames" }),
      toggleSettings: () => dispatch({ type: "toggleSettings" }),
      closeDialog: () => dispatch({ type: "closeDialog" }),
      pickGame: (game: GameId) => dispatch({ type: "pickGame", game }),
      type: (query: string) => dispatch({ type: "type", query }),
      wakeSearch: () => dispatch({ type: "wakeSearch" }),
      sleepSearch: () => dispatch({ type: "sleepSearch" }),
      clearSearch: () => dispatch({ type: "clearSearch" }),
      tapSlot: (entry: PlacedEntry | null) => dispatch({ type: "tapSlot", entry }),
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

  useBoxNavigation({ stage, paused: dialog !== null || !layout, step: actions.stepBox });

  return {
    state,
    actions,
    game,
    loading,
    layout,
    options,
    found,
    hit,
    runBoxes,
    settings,
    setSettings,
    tracking,
    setTracking,
    caught: tracking.on ? caught : null,
    tracked,
    markCaught,
    theme,
    setTheme,
    setStage,
    setPanel,
  };
}
