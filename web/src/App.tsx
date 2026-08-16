import { useEffect, useMemo, useState } from "react";
import { BoxGrid } from "./components/BoxGrid";
import { ResultGroup } from "./components/ResultGroup";
import { loadLayout } from "./data";
import { boxOf, type BoxWidth } from "./grid";
import { search } from "./search";
import { DEX_LABELS, GAMES, type GameId, type Layout } from "./types";

export default function App() {
  const [gameId, setGameId] = useState<GameId>("legends-za");
  const [layout, setLayout] = useState<Layout | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [width, setWidth] = useState<BoxWidth>(6);

  // The box on screen. Browsing moves it; searching jumps it.
  const [viewBox, setViewBox] = useState(1);
  const [highlight, setHighlight] = useState<number[]>([]);

  const game = GAMES.find((g) => g.id === gameId)!;

  useEffect(() => {
    let live = true;
    setLoading(true);
    loadLayout(gameId).then((l) => {
      if (!live) return;
      setLayout(l);
      setLoading(false);
      setViewBox(1);
      setHighlight([]);
    });
    return () => {
      live = false;
    };
  }, [gameId]);

  const results = useMemo(
    () => (layout ? search(layout, query) : null),
    [layout, query],
  );

  const boxCount = useMemo(() => {
    if (!layout) return 1;
    const last = layout.sections[layout.sections.length - 1];
    return last.end_box + offset;
  }, [layout, offset]);

  // A search jumps the view to its first hit; clearing it leaves you where you
  // are, so the box you were reading does not vanish under you.
  useEffect(() => {
    const first = results?.groups[0];
    if (!first) {
      setHighlight([]);
      return;
    }
    const positions = first.entries.map((e) => e.position + offset * 30);
    setHighlight(positions);
    setViewBox(boxOf(positions[0]));
  }, [results, offset]);

  const highlightSet = useMemo(() => new Set(highlight), [highlight]);

  return (
    <div className="app">
      <header className="masthead">
        <h1 className="masthead__title">Full Form Living Dex</h1>
        <p className="masthead__sub">
          Where a Pokémon actually goes once every form has a slot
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

      <div className={"status " + (game.verified ? "status--ok" : "status--warn")}>
        <strong>{game.verified ? "Verified" : "Unverified"}</strong>
        <span>{game.note}</span>
      </div>

      <div className="controls">
        <input
          className="controls__search"
          placeholder="Search a Pokémon — or just browse the boxes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        <label className="controls__field">
          <span>Offset</span>
          <select value={offset} onChange={(e) => setOffset(Number(e.target.value))}>
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "box" : "boxes"}
              </option>
            ))}
          </select>
        </label>
        <label className="controls__field">
          <span>Grid</span>
          <select
            value={width}
            onChange={(e) => setWidth(Number(e.target.value) as BoxWidth)}
          >
            <option value={6}>6 wide — in game</option>
            <option value={5}>5 wide — HOME</option>
          </select>
        </label>
      </div>

      {loading && <p className="hint">Loading {game.name}…</p>}

      {!loading && layout && (
        <>
          <div className="sections">
            {layout.sections.map((s) => (
              <button
                key={s.dex}
                className="sections__item"
                onClick={() => {
                  setHighlight([]);
                  setViewBox(s.start_box + offset);
                }}
                title={`Jump to the start of ${DEX_LABELS[s.dex] ?? s.dex}`}
              >
                <span className="sections__name">
                  {DEX_LABELS[s.dex] ?? s.dex}
                </span>
                <span className="sections__range">
                  Box {s.start_box + offset} → Box {s.end_box + offset}
                </span>
                <span className="sections__count">{s.entries} entries</span>
              </button>
            ))}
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
                  Nothing matching “{results.query}” in {game.name}.
                </p>
              )}

              {results && results.kind === "number" && results.speciesCount > 1 && (
                <p className="warn">
                  Dex #{results.query} refers to {results.speciesCount} different
                  Pokémon here — one per dex. The DLC dexes renumber from 1, which
                  is why searching by name is more reliable.
                </p>
              )}

              {results?.groups.map((g) => (
                <ResultGroup
                  key={g.key}
                  group={g}
                  offsetBoxes={offset}
                  selected={highlight.includes(g.entries[0].position + offset * 30)}
                  onSelect={(box, positions) => {
                    setHighlight(positions);
                    setViewBox(box);
                  }}
                />
              ))}
            </div>

            <aside className="viewer">
              <BoxGrid
                entries={layout.entries}
                sections={layout.sections}
                box={viewBox}
                boxCount={boxCount}
                offsetBoxes={offset}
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
