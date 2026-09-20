import { useCallback, useEffect, useMemo, useState } from "react";
import { BoxGrid } from "./components/BoxGrid";
import { BoxRail } from "./components/BoxRail";
import { Inspector } from "./components/Inspector";
import { ResultPanel } from "./components/ResultPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { applicabilityOf } from "./applicability";
import { loadCatalog } from "./data";
import type { BoxWidth } from "./grid";
import { boxCount as boxCountOf, computeLayout } from "./layout";
import { search } from "./search";
import { defaultSettings } from "./settings";
import { applyTheme, initialTheme, type Theme } from "./theme";
import { useBoxNavigation } from "./useBoxNavigation";
import { GAMES, type Catalog, type GameId, type PlacedEntry, type Settings } from "./types";

const STORAGE_KEY = "livingdex.settings.v1";

/** Settings are per game, so they persist as a map keyed by game. */
function loadStored(): Partial<Record<GameId, Settings>> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function store(all: Partial<Record<GameId, Settings>>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Private browsing and blocked site data are fine; settings just reset.
  }
}

export default function App() {
  const [gameId, setGameId] = useState<GameId>("legends-za");
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [width, setWidth] = useState<BoxWidth>(6);
  const [showSettings, setShowSettings] = useState(false);
  const [viewBox, setViewBox] = useState(1);
  const [focused, setFocused] = useState<PlacedEntry | null>(null);
  const [theme, setTheme] = useState<Theme>(initialTheme);

  // A search is awake while it drives the panel, the highlight and the rail. It
  // goes dormant when you tap a slot - the text stays in the field, pointed at
  // nothing - and wakes when you come back to the field.
  const [awake, setAwake] = useState(true);

  const [allSettings, setAllSettings] = useState<Partial<Record<GameId, Settings>>>(
    loadStored,
  );

  const game = GAMES.find((g) => g.id === gameId)!;

  // Memoised for its identity, not its cost. A game with no stored overrides
  // falls back to a fresh defaults object, and re-allocating it every render
  // invalidated the layout memo, then the results memo, then re-fired the
  // effect that jumps to a search's first hit - pinning you to that box for as
  // long as the search was active.
  const settings = useMemo(
    () => allSettings[gameId] ?? defaultSettings(),
    [allSettings, gameId],
  );
  const dirty = JSON.stringify(settings) !== JSON.stringify(defaultSettings());

  const updateSettings = (next: Settings) => {
    const all = { ...allSettings, [gameId]: next };
    setAllSettings(all);
    store(all);
  };

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    loadCatalog(gameId).then((c) => {
      if (!live) return;
      setCatalog(c);
      setLoading(false);
      setViewBox(1);
      setFocused(null);
    });
    return () => {
      live = false;
    };
  }, [gameId]);

  const layout = useMemo(
    () => (catalog ? computeLayout(catalog, settings) : null),
    [catalog, settings],
  );

  const results = useMemo(
    () => (layout ? search(layout, query) : null),
    [layout, query],
  );

  const boxCount = layout ? boxCountOf(layout) : 1;

  /** What the search is showing. Dormant, it shows nothing. */
  const found = awake ? results : null;

  /** Every position a search matched. Null browses, so nothing is played down. */
  const hit = useMemo(() => {
    if (!found || found.groups.length === 0) return null;
    return new Set(found.groups.flatMap((g) => g.entries.map((e) => e.position)));
  }, [found]);

  /** Boxes a match touches, so the rail shows the span before you page into it. */
  const runBoxes = useMemo(() => {
    if (!found) return new Set<number>();
    return new Set(found.groups.flatMap((g) => g.entries.map((e) => e.box)));
  }, [found]);

  // A search jumps to its first hit. This follows the query text and not what
  // the panel is showing, so waking a dormant search leaves you on the box you
  // paged to; clearing one does the same, rather than moving you somewhere new.
  useEffect(() => {
    const first = results?.groups[0];
    if (!first) return;
    setViewBox(first.entries[0].box);
    setFocused(null);
  }, [results]);

  // Changing settings can shrink the dex past the box you were looking at.
  useEffect(() => {
    setViewBox((b) => Math.min(b, boxCount));
  }, [boxCount]);

  // Held as state, not a ref: switching games unmounts the box while the new
  // catalogue loads, and what the wheel binds to has to follow it back.
  const [stage, setStage] = useState<HTMLDivElement | null>(null);

  /** Paging anywhere drops the focused slot, which belonged to the box you left. */
  const goToBox = useCallback((box: number) => {
    setFocused(null);
    setViewBox(box);
  }, []);

  const stepBox = useCallback(
    (delta: number) => {
      setFocused(null);
      setViewBox((b) => Math.min(boxCount, Math.max(1, b + delta)));
    },
    [boxCount],
  );

  // The wheel over the box, and the arrow keys anywhere you are not typing.
  useBoxNavigation({
    stage,
    paused: showSettings || !layout,
    step: stepBox,
  });

  // Which settings could change anything in *this* game, and the numbers to
  // label them with. Derived, so the panel cannot name what the game lacks.
  const applicability = useMemo(
    () => (catalog ? applicabilityOf(catalog) : null),
    [catalog],
  );

  return (
    <div className="app">
      <header className="top">
        <span className="top__brand">Full Form</span>

        <nav className="games">
          {GAMES.map((g) => (
            <button
              key={g.id}
              className={"games__tab" + (g.id === gameId ? " is-active" : "")}
              // The query carries across games, and asking it of a new game is
              // asking it afresh.
              onClick={() => {
                setAwake(true);
                setGameId(g.id);
              }}
            >
              {g.name}
            </button>
          ))}
        </nav>

        <div className="top__tools">
          <div className={"find" + (found ? " is-active" : "")}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
            <input
              value={query}
              onChange={(e) => {
                setAwake(true);
                setQuery(e.target.value);
              }}
              onFocus={() => setAwake(true)}
              // Escape puts the search down without losing it. Blurring is the
              // point: it leaves somewhere to click back into, and hands the
              // arrow keys back to the box.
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
                title={
                  w === 6
                    ? "6 wide — the games, and HOME on Switch"
                    : "5 wide — HOME on mobile"
                }
              >
                {w}
              </button>
            ))}
          </div>

          <button
            className="iconbtn"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
            title={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4.2" />
                <path d="M12 2.4v2.3M12 19.3v2.3M21.6 12h-2.3M4.7 12H2.4M18.8 5.2l-1.6 1.6M6.8 17.2l-1.6 1.6M18.8 18.8l-1.6-1.6M6.8 6.8 5.2 5.2" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20.5 14.6A8.6 8.6 0 0 1 9.4 3.5a8.6 8.6 0 1 0 11.1 11.1z" />
              </svg>
            )}
          </button>

          <button
            className={"iconbtn gear" + (dirty ? " is-dirty" : "")}
            onClick={() => setShowSettings((v) => !v)}
            aria-expanded={showSettings}
            aria-label="Settings"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
        </div>
      </header>

      {loading && <p className="loading">Loading {game.name}…</p>}

      {!loading && layout && (
        <main className="main">
          {/* Cells are square, so the box is as tall as it is wide times its
              row count. CSS sizes it off whichever runs out first. */}
          <div
            className="stage"
            ref={setStage}
            style={
              { "--box-ratio": width / (30 / width) } as React.CSSProperties
            }
          >
            <BoxGrid
              layout={layout}
              box={viewBox}
              boxCount={boxCount}
              width={width}
              hit={hit}
              focused={focused}
              // Tapping a slot is the gesture that puts a search down. An empty
              // one has nothing to put it down for, so it keeps the answer.
              onFocus={(entry) => {
                if (entry) setAwake(false);
                setFocused(entry);
              }}
              onNavigate={goToBox}
            />
            <BoxRail
              sections={layout.sections}
              box={viewBox}
              run={runBoxes}
              onNavigate={goToBox}
            />
          </div>

          <aside className="panel">
            {found ? (
              <ResultPanel
                result={found}
                gameName={game.name}
                onSelectBox={goToBox}
                // A form row is somewhere to go within the search, not away
                // from it, so this one leaves the search awake.
                onSelectEntry={(entry) => {
                  setViewBox(entry.box);
                  setFocused(entry);
                }}
              />
            ) : (
              <Inspector
                layout={layout}
                entry={focused}
                box={viewBox}
                // Following a line is navigation, same as tapping a row in a
                // search result: go to that slot and keep the panel open on it.
                onSelectEntry={(entry) => {
                  setViewBox(entry.box);
                  setFocused(entry);
                }}
              />
            )}

            <footer className="panel__foot">
              <div
                className={
                  "verdict " + (game.verified ? "verdict--ok" : "verdict--warn")
                }
                title={game.note}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  {game.verified ? (
                    <path d="M4.5 12.5 10 18 20 6.5" />
                  ) : (
                    <>
                      <path d="M12 9v5" />
                      <circle cx="12" cy="17.4" r=".9" fill="currentColor" />
                      <path d="M10.3 3.9 2.6 17.5a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
                    </>
                  )}
                </svg>
                {game.verified ? "Verified" : "Unverified"}
              </div>
              <span className="panel__total">
                {layout.total_entries.toLocaleString()} slots · {boxCount} boxes
              </span>
            </footer>
          </aside>
        </main>
      )}

      {showSettings && applicability && (
        <>
          <div className="scrim" onClick={() => setShowSettings(false)} />
          <SettingsPanel
            settings={settings}
            onChange={updateSettings}
            info={applicability}
            gameName={game.name}
            dirty={dirty}
            onReset={() => updateSettings(defaultSettings())}
            onClose={() => setShowSettings(false)}
          />
        </>
      )}
    </div>
  );
}
