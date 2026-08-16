import { useEffect, useMemo, useState } from "react";
import { BoxGrid } from "./components/BoxGrid";
import { ResultGroup } from "./components/ResultGroup";
import { loadLayout } from "./data";
import { boxOf, type BoxWidth } from "./grid";
import { search } from "./search";
import { DEX_LABELS, GAMES, type GameId, type Layout } from "./types";

interface Selection {
  box: number;
  positions: number[];
}

export default function App() {
  const [gameId, setGameId] = useState<GameId>("legends-za");
  const [layout, setLayout] = useState<Layout | null>(null);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [width, setWidth] = useState<BoxWidth>(6);
  const [selection, setSelection] = useState<Selection | null>(null);

  const game = GAMES.find((g) => g.id === gameId)!;

  useEffect(() => {
    let live = true;
    setLoading(true);
    loadLayout(gameId).then((l) => {
      if (!live) return;
      setLayout(l);
      setLoading(false);
      setSelection(null);
    });
    return () => {
      live = false;
    };
  }, [gameId]);

  const results = useMemo(
    () => (layout ? search(layout, query) : null),
    [layout, query],
  );

  // Selecting nothing yet? Show the first hit so an answer is always visible.
  const firstGroup = results?.groups[0];
  const active: Selection | null =
    selection ??
    (firstGroup
      ? {
          box: boxOf(firstGroup.entries[0].position + offset * 30),
          positions: firstGroup.entries.map((e) => e.position + offset * 30),
        }
      : null);

  const highlight = useMemo(
    () => new Set(active?.positions ?? []),
    [active],
  );

  return (
    <div className="app">
      <header className="masthead">
        <div>
          <h1 className="masthead__title">Full Form Living Dex</h1>
          <p className="masthead__sub">
            Where a Pokémon actually goes once every form has a slot
          </p>
        </div>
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
          placeholder="Search a Pokémon — or a dex number"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setSelection(null);
          }}
          autoFocus
        />
        <label className="controls__field">
          <span>Offset</span>
          <select
            value={offset}
            onChange={(e) => {
              setOffset(Number(e.target.value));
              setSelection(null);
            }}
          >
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
              <div key={s.dex} className="sections__item">
                <span className="sections__name">
                  {DEX_LABELS[s.dex] ?? s.dex}
                </span>
                <span className="sections__range">
                  Box {s.start_box + offset} → Box {s.end_box + offset}
                </span>
                <span className="sections__count">{s.entries} entries</span>
              </div>
            ))}
          </div>

          <main className="body">
            <div className="results">
              {!results && (
                <p className="hint">
                  Type a name to find its true position. Try{" "}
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
                  selected={active?.positions.includes(
                    g.entries[0].position + offset * 30,
                  ) ?? false}
                  onSelect={(box, positions) => setSelection({ box, positions })}
                />
              ))}
            </div>

            <aside className="viewer">
              {active ? (
                <BoxGrid
                  entries={layout.entries}
                  box={active.box}
                  offsetBoxes={offset}
                  width={width}
                  highlight={highlight}
                />
              ) : (
                <div className="viewer__empty">
                  <p>The box appears here, with your Pokémon highlighted.</p>
                </div>
              )}
            </aside>
          </main>
        </>
      )}
    </div>
  );
}
