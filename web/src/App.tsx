import { useCallback, useEffect, useMemo, useState } from "react";
import { BoxGrid } from "./components/BoxGrid";
import { BoxRail } from "./components/BoxRail";
import { GameSheet } from "./components/GameSheet";
import { GameTitle } from "./components/GameTitle";
import { CheckIcon, GearIcon, GridIcon, MoonIcon, SearchIcon, SunIcon, WarningIcon } from "./components/icons";
import { Inspector } from "./components/Inspector";
import { ResultPanel, spokenResult } from "./components/ResultPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { GAMES, loadCatalog, type Catalog, type GameId } from "./catalog";
import {
  computeLayout,
  defaultSettings,
  isDefault,
  sectionOf,
  type BoxWidth,
  type PlacedEntry,
} from "./layout";
import { startOffline } from "./offline";
import { optionsFor } from "./options";
import { preloadBoxes } from "./preload";
import { reveal } from "./reveal";
import { search } from "./search";
import { useSettings, useTheme } from "./storage";
import { useBoxNavigation } from "./useBoxNavigation";

export default function App() {
  const [gameId, setGameId] = useState<GameId>("legends-za");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [query, setQuery] = useState("");
  const [width, setWidth] = useState<BoxWidth>(6);
  const [showSettings, setShowSettings] = useState(false);
  const [showGames, setShowGames] = useState(false);
  const [viewBox, setViewBox] = useState(1);
  const [focused, setFocused] = useState<PlacedEntry | null>(null);
  const [theme, setTheme] = useTheme();
  const [settings, setSettings] = useSettings(gameId);
  // A search is awake while it drives the panel, highlight and rail. Tapping a
  // slot puts it to sleep (the text stays); focusing the field wakes it.
  const [awake, setAwake] = useState(true);
  // State rather than a ref, so the wheel binding follows the box when a game
  // switch replaces it.
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const [panel, setPanel] = useState<HTMLElement | null>(null);
  // On a phone, whichever of the box or panel just changed off screen.
  const [scrollTo, setScrollTo] = useState<"stage" | "panel" | null>(null);
  // Read by screen readers through the live region.
  const [spoken, setSpoken] = useState("");

  const game = GAMES.find((g) => g.id === gameId)!;
  const loading = catalog?.game !== gameId;

  useEffect(() => {
    let live = true;
    loadCatalog(gameId).then((c) => {
      if (!live) return;
      setCatalog(c);
      setViewBox(1);
      setFocused(null);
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
    () => (catalog && !loading ? optionsFor(catalog, { national_dex: settings.national_dex }) : null),
    [catalog, loading, settings.national_dex],
  );
  const results = useMemo(() => (layout ? search(layout, query) : null), [layout, query]);

  // Announced once typing pauses, not per keystroke.
  useEffect(() => {
    if (!results) return;
    const timer = setTimeout(() => setSpoken(spokenResult(results, game.name)), 700);
    return () => clearTimeout(timer);
  }, [results, game.name]);

  useEffect(() => {
    if (!scrollTo) return;
    reveal(scrollTo === "stage" ? stage : panel);
    setScrollTo(null);
  }, [scrollTo, stage, panel]);
  const boxes = layout?.boxes ?? 1;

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
    if (!first) return;
    setViewBox(first.entries[0].box);
    setFocused(null);
  }, [results]);

  // Settings can shrink the dex past the box on screen.
  useEffect(() => {
    setViewBox((b) => Math.min(b, boxes));
  }, [boxes]);

  // The boxes either side load ahead of paging. The first time this settles,
  // the box on screen is drawn and the offline download can start.
  useEffect(() => {
    if (layout) preloadBoxes(layout, viewBox).then(startOffline);
  }, [layout, viewBox]);

  const showBox = useCallback(
    (box: number) => {
      if (box === viewBox || !layout) return;
      setViewBox(box);
      setSpoken(`Box ${box}, ${sectionOf(layout, box)?.label ?? "Offset"}`);
    },
    [viewBox, layout],
  );

  const goToBox = useCallback(
    (box: number) => {
      setFocused(null);
      showBox(box);
    },
    [showBox],
  );

  const stepBox = useCallback(
    (delta: number) => goToBox(Math.min(boxes, Math.max(1, viewBox + delta))),
    [goToBox, boxes, viewBox],
  );

  // From the panel, so the box it changes may be scrolled away above it.
  const selectBox = (box: number) => {
    goToBox(box);
    setScrollTo("stage");
  };

  const goToEntry = (entry: PlacedEntry) => {
    showBox(entry.box);
    setFocused(entry);
    setScrollTo("stage");
  };

  useBoxNavigation({ stage, paused: showSettings || showGames || !layout, step: stepBox });

  const themeLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";

  return (
    <div className="app">
      <header className="top">
        <span className="top__brand">Full Form</span>

        <button
          className="pick"
          onClick={() => setShowGames(true)}
          aria-haspopup="dialog"
          aria-expanded={showGames}
          aria-label={`Game: ${game.name}`}
        >
          <span className="pick__name">
            <GameTitle game={game} />
          </span>
          <GridIcon />
        </button>

        <div className="top__tools">
          <div className={"find" + (found ? " is-active" : "")}>
            <SearchIcon />
            <input
              value={query}
              onChange={(e) => {
                setAwake(true);
                setQuery(e.target.value);
              }}
              onFocus={() => setAwake(true)}
              // Escape puts the search to sleep and hands the arrow keys back.
              onKeyDown={(e) => {
                if (e.key !== "Escape" || !query) return;
                setAwake(false);
                e.currentTarget.blur();
              }}
              placeholder="Search a Pokémon"
              aria-label="Search a Pokémon"
              autoFocus
            />
            {query && (
              <button
                className="find__clear"
                onClick={() => {
                  setQuery("");
                  setAwake(true);
                }}
                aria-label="Clear search"
              >
                &times;
              </button>
            )}
          </div>

          <div className="widths" role="group" aria-label="Box width">
            {([6, 5] as BoxWidth[]).map((w) => (
              <button
                key={w}
                className={"widths__btn" + (w === width ? " is-active" : "")}
                onClick={() => setWidth(w)}
                aria-pressed={w === width}
                title={w === 6 ? "6 wide — the games, and HOME on Switch" : "5 wide — HOME on mobile"}
              >
                {w}
              </button>
            ))}
          </div>

          <button
            className="iconbtn"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={themeLabel}
            title={themeLabel}
          >
            {theme === "dark" ? <SunIcon /> : <MoonIcon />}
          </button>

          <button
            className={"iconbtn gear" + (isDefault(settings) ? "" : " is-dirty")}
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            aria-label="Settings"
          >
            <GearIcon />
          </button>
        </div>
      </header>

      {loading && <p className="loading">Loading {game.name}…</p>}

      {layout && (
        <main className="main">
          {/* Cells are square, so the box's aspect ratio is columns / rows. */}
          <div
            className="stage"
            ref={setStage}
            style={{ "--box-ratio": width / (30 / width) } as React.CSSProperties}
          >
            <BoxGrid
              layout={layout}
              box={viewBox}
              width={width}
              hit={hit}
              focused={focused}
              onFocus={(entry) => {
                // Tapping a filled slot puts the search to sleep.
                if (entry) {
                  setAwake(false);
                  setScrollTo("panel");
                }
                setFocused(entry);
              }}
              onNavigate={goToBox}
            />
            <BoxRail sections={layout.sections} box={viewBox} run={runBoxes} onNavigate={goToBox} />
          </div>

          <aside className="panel" ref={setPanel}>
            {found ? (
              <ResultPanel
                result={found}
                gameName={game.name}
                onSelectBox={selectBox}
                onSelectEntry={goToEntry}
              />
            ) : (
              <Inspector layout={layout} entry={focused} box={viewBox} onSelectEntry={goToEntry} />
            )}

            <footer className="panel__foot">
              <div
                className={"verdict " + (game.verified ? "verdict--ok" : "verdict--warn")}
                title={
                  game.verified
                    ? "Checked slot by slot against a completed dex"
                    : "Not yet checked against a completed dex"
                }
              >
                {game.verified ? <CheckIcon /> : <WarningIcon />}
                {game.verified ? "Verified" : "Unverified"}
              </div>
              <span className="panel__total">
                {layout.entries.length.toLocaleString()} slots · {boxes} boxes
              </span>
            </footer>
          </aside>
        </main>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {spoken}
      </p>

      {showGames && (
        <GameSheet
          current={gameId}
          onPick={(id) => {
            setShowGames(false);
            setAwake(true);
            setGameId(id);
          }}
          onClose={() => setShowGames(false)}
        />
      )}

      {showSettings && options && (
        <SettingsPanel
          settings={settings}
          onChange={setSettings}
          options={options}
          gameName={game.name}
          dirty={!isDefault(settings)}
          onReset={() => setSettings(defaultSettings())}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
