import { BoxGrid } from "./components/BoxGrid";
import { BoxRail } from "./components/BoxRail";
import { DexView } from "./components/DexView";
import { GameSheet } from "./components/GameSheet";
import { GameTitle } from "./components/GameTitle";
import { HelpPanel } from "./components/HelpPanel";
import { Inspector } from "./components/Inspector";
import { DexIcon, GearIcon, GridIcon, InfoIcon, SearchIcon } from "./components/icons";
import { Overview } from "./components/Overview";
import { ResultPanel } from "./components/ResultPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { Shiny } from "./components/Sprite";
import { defaultSettings, isDefault } from "./layout";
import { useApp } from "./useApp";
import { stepThrough } from "./useShortcuts";

export default function App() {
  const {
    state: { game: gameId, catalog, box, focused, cursor, query, dialog, view, spoken },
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
    caught,
    tracked,
    markCaught,
    theme,
    setTheme,
    setStage,
    panel,
    setPanel,
    searchField,
  } = useApp();

  const page = (
    <div className="app">
      <header className="top">
        <span className="top__brand">Full Form</span>

        <button
          type="button"
          className="pick"
          onClick={actions.openGames}
          aria-haspopup="dialog"
          aria-expanded={dialog === "games"}
          aria-label={`Game: ${game.name}`}
          aria-keyshortcuts="G"
          title="Game (G)"
        >
          <span className="pick__name">
            <GameTitle game={game} />
          </span>
          <GridIcon />
        </button>

        <div className="top__tools">
          <div className={`find${found ? " is-active" : ""}`}>
            <SearchIcon />
            <input
              ref={searchField}
              value={query}
              onChange={(e) => actions.type(e.target.value)}
              onFocus={actions.wakeSearch}
              onKeyDown={(e) => {
                // Down steps into the results.
                if (e.key === "ArrowDown" && panel && stepThrough(panel, null, 1)) {
                  e.preventDefault();
                }
                // Escape puts the search to sleep and hands the arrow keys back.
                if (e.key !== "Escape" || !query) return;
                actions.sleepSearch();
                e.currentTarget.blur();
              }}
              placeholder="Search a Pokémon"
              aria-label="Search a Pokémon"
              aria-keyshortcuts="/"
              // biome-ignore lint/a11y/noAutofocus: searching is what the page is for
              autoFocus
            />
            {query && (
              <button
                type="button"
                className="find__clear"
                onClick={actions.clearSearch}
                aria-label="Clear search"
              >
                &times;
              </button>
            )}
          </div>

          <button
            type="button"
            className={`iconbtn${view === "dex" ? " is-active" : ""}`}
            onClick={actions.toggleDex}
            aria-pressed={view === "dex"}
            aria-label="Whole dex"
            aria-keyshortcuts="Z"
            title="Whole dex (Z)"
          >
            <DexIcon />
          </button>

          <button
            type="button"
            className={`iconbtn gear${!loaded || isDefault(settings) ? "" : " is-dirty"}`}
            onClick={actions.toggleSettings}
            aria-expanded={dialog === "settings"}
            aria-label="Settings"
            aria-keyshortcuts="S"
            title="Settings (S)"
          >
            <GearIcon />
          </button>

          <button
            type="button"
            className="iconbtn"
            onClick={actions.toggleHelp}
            aria-haspopup="dialog"
            aria-expanded={dialog === "help"}
            aria-label="Help"
            aria-keyshortcuts="?"
            title="Help (?)"
          >
            <InfoIcon />
          </button>
        </div>
      </header>

      {loading && <p className="loading">Loading {game.name}…</p>}

      {layout && catalog && (
        <main className="main">
          <div className={`stage${view === "dex" ? " stage--dex" : ""}`} ref={setStage}>
            {view === "dex" ? (
              <DexView
                layout={layout}
                box={box}
                hit={hit}
                caught={caught}
                tracked={tracked}
                onSelectEntry={actions.selectEntry}
                onSelectBox={actions.selectBox}
              />
            ) : (
              <>
                <BoxGrid
                  layout={layout}
                  box={box}
                  hit={hit}
                  focused={focused}
                  cursor={cursor}
                  onFocus={actions.tapSlot}
                  onNavigate={actions.goToBox}
                  caught={caught}
                  missing={tracking.missing}
                  onMark={markCaught}
                  onPoint={actions.pointAt}
                  onMove={actions.moveCursor}
                />
                <BoxRail
                  sections={layout.sections}
                  box={box}
                  run={runBoxes}
                  done={tracked?.done ?? null}
                  caught={tracked?.dexes ?? null}
                  onNavigate={actions.goToBox}
                />
              </>
            )}
          </div>

          <aside
            className={`panel${found || focused ? "" : " panel--idle"}`}
            ref={setPanel}
            // Up and down walk its buttons; up from the first goes back to the search.
            onKeyDown={(e) => {
              if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
              if (e.metaKey || e.ctrlKey || e.altKey) return;
              const delta = e.key === "ArrowDown" ? 1 : -1;
              if (
                stepThrough(e.currentTarget, document.activeElement, delta, searchField.current)
              ) {
                e.preventDefault();
              }
            }}
          >
            {found ? (
              <ResultPanel
                result={found}
                gameName={game.name}
                elsewhere={elsewhere}
                onSelectBox={actions.selectBox}
                onSelectEntry={actions.selectEntry}
                onSearchIn={actions.searchIn}
              />
            ) : focused ? (
              <Inspector
                layout={layout}
                catalog={catalog}
                entry={focused}
                onSelectEntry={actions.selectEntry}
                got={caught ? caught.has(focused.id) : null}
                onMark={markCaught}
              />
            ) : (
              <Overview
                layout={layout}
                gameName={game.name}
                tracked={tracked}
                onSelectBox={actions.selectBox}
              />
            )}
          </aside>
        </main>
      )}

      <p className="sr-only" role="status" aria-live="polite">
        {spoken}
      </p>

      {dialog === "games" && (
        <GameSheet current={gameId} onPick={actions.pickGame} onClose={actions.closeDialog} />
      )}

      {dialog === "help" && <HelpPanel onClose={actions.closeDialog} />}

      {dialog === "settings" && options && layout && (
        <SettingsPanel
          settings={settings}
          onChange={setSettings}
          options={options}
          gameName={game.name}
          dirty={!isDefault(settings)}
          onReset={() => setSettings(defaultSettings())}
          theme={theme}
          onTheme={setTheme}
          tracking={tracking}
          onTracking={setTracking}
          shiny={shiny}
          onShiny={setShiny}
          layout={layout}
          caught={caught}
          onClose={actions.closeDialog}
        />
      )}
    </div>
  );
  return <Shiny.Provider value={shiny}>{page}</Shiny.Provider>;
}
