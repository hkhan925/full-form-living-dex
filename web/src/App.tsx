import { useEffect, useMemo, useState } from "react";
import { BoxGrid } from "./components/BoxGrid";
import { ResultGroup } from "./components/ResultGroup";
import { SettingsPanel } from "./components/SettingsPanel";
import { applicabilityOf } from "./applicability";
import { loadCatalog } from "./data";
import type { BoxWidth } from "./grid";
import { boxCount as boxCountOf, boxOf, computeLayout } from "./layout";
import { search } from "./search";
import { defaultSettings } from "./settings";
import {
  DEX_LABELS,
  GAMES,
  type Catalog,
  type GameId,
  type Settings,
} from "./types";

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

  const [allSettings, setAllSettings] = useState<
    Partial<Record<GameId, Settings>>
  >(loadStored);

  const [viewBox, setViewBox] = useState(1);
  const [highlight, setHighlight] = useState<number[]>([]);

  const game = GAMES.find((g) => g.id === gameId)!;
  const settings = allSettings[gameId] ?? defaultSettings();
  const dirty = JSON.stringify(settings) !== JSON.stringify(defaultSettings());

  const updateSettings = (next: Settings) => {
    const all = { ...allSettings, [gameId]: next };
    setAllSettings(all);
    store(all);
  };

  useEffect(() => {
    let live = true;
    setLoading(true);
    loadCatalog(gameId).then((c) => {
      if (!live) return;
      setCatalog(c);
      setLoading(false);
      setViewBox(1);
      setHighlight([]);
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

  // A search jumps the view to its first hit; clearing it leaves you where you
  // are, so the box you were reading does not vanish under you.
  useEffect(() => {
    const first = results?.groups[0];
    if (!first) {
      setHighlight([]);
      return;
    }
    const positions = first.entries.map((e) => e.position);
    setHighlight(positions);
    setViewBox(boxOf(positions[0]));
  }, [results]);

  // Changing settings can shrink the dex past the box you were looking at.
  useEffect(() => {
    setViewBox((b) => Math.min(b, boxCount));
  }, [boxCount]);

  const highlightSet = useMemo(() => new Set(highlight), [highlight]);

  // Which settings could change anything in *this* game, and the examples to
  // describe them with. Derived rather than written down, so the copy cannot
  // name a Pokemon the game does not contain.
  const applicability = useMemo(
    () => (catalog ? applicabilityOf(catalog) : null),
    [catalog],
  );

  return (
    <div className="app">
      <header className="masthead">
        <h1 className="masthead__title">Full Form Living Dex</h1>
        <p className="masthead__sub">
          Where a Pokemon actually goes once every form has a slot
        </p>
      </header>

      <nav className="games">
        {GAMES.map((g) => (
          <button
            key={g.id}
            className={"games__tab" + (g.id === gameId ? " is-active" : "")}
            onClick={() => setGameId(g.id)}
          >
            {g.name}
            {!g.verified && <span className="games__dot" title="Unverified" />}
          </button>
        ))}
      </nav>

      <div
        className={"status " + (game.verified ? "status--ok" : "status--warn")}
      >
        <strong>{game.verified ? "Verified" : "Unverified"}</strong>
        <span>{game.note}</span>
      </div>

      <div className="controls">
        <input
          className="controls__search"
          placeholder="Search a Pokemon - or just browse the boxes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <label className="controls__field">
          <span>Grid</span>
          <select
            value={width}
            onChange={(e) => setWidth(Number(e.target.value) as BoxWidth)}
          >
            <option value={6}>6 wide - in game</option>
            <option value={5}>5 wide - HOME</option>
          </select>
        </label>
        <button
          className={"controls__settings" + (dirty ? " is-dirty" : "")}
          onClick={() => setShowSettings((v) => !v)}
          aria-expanded={showSettings}
        >
          {dirty ? "Settings ·" : "Settings"}
        </button>
      </div>

      {showSettings && applicability && (
        <SettingsPanel
          settings={settings}
          onChange={updateSettings}
          info={applicability}
          gameName={game.name}
          dirty={dirty}
          onReset={() => updateSettings(defaultSettings())}
        />
      )}

      {loading && <p className="hint">Loading {game.name}...</p>}

      {!loading && layout && (
        <>
          <div className="sections">
            {layout.sections.map((s) => (
              <button
                key={s.dex}
                className="sections__item"
                onClick={() => {
                  setHighlight([]);
                  setViewBox(s.start_box);
                }}
                title={`Jump to the start of ${DEX_LABELS[s.dex] ?? s.dex}`}
              >
                <span className="sections__name">
                  {DEX_LABELS[s.dex] ?? s.dex}
                </span>
                <span className="sections__range">
                  Box {s.start_box} to {s.end_box}
                </span>
                <span className="sections__count">{s.entries} entries</span>
              </button>
            ))}
            <span className="sections__total">
              {layout.total_entries} slots · {boxCount} boxes
            </span>
          </div>

          <main className="body">
            <div className="results">
              {!results && (
                <p className="hint">
                  Page through the boxes on the right, or search a name to jump
                  to one. Try{" "}
                  <button className="link" onClick={() => setQuery("applin")}>
                    Applin
                  </button>{" "}
                  or{" "}
                  <button className="link" onClick={() => setQuery("oricorio")}>
                    Oricorio
                  </button>{" "}
                  to see a species that occupies a slot in several dexes.
                </p>
              )}

              {results && results.groups.length === 0 && (
                <p className="hint">
                  Nothing matching &ldquo;{results.query}&rdquo; in {game.name}.
                </p>
              )}

              {results &&
                results.kind === "number" &&
                results.speciesCount > 1 && (
                  <p className="warn">
                    Dex #{results.query} refers to {results.speciesCount}{" "}
                    different Pokemon here - one per dex. The DLC dexes renumber
                    from 1, which is why searching by name is more reliable.
                  </p>
                )}

              {results?.groups.map((g) => (
                <ResultGroup
                  key={g.key}
                  group={g}
                  selected={highlight.includes(g.entries[0].position)}
                  onSelect={(box, positions) => {
                    setHighlight(positions);
                    setViewBox(box);
                  }}
                />
              ))}
            </div>

            <aside className="viewer">
              <BoxGrid
                layout={layout}
                box={viewBox}
                boxCount={boxCount}
                width={width}
                highlight={highlightSet}
                onNavigate={setViewBox}
              />
            </aside>
          </main>
        </>
      )}
    </div>
  );
}
