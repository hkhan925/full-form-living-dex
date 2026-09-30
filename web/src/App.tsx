import { BoxGrid } from "./components/BoxGrid";
import { BoxRail } from "./components/BoxRail";
import { GameSheet } from "./components/GameSheet";
import { GameTitle } from "./components/GameTitle";
import { Inspector } from "./components/Inspector";
import { GearIcon, GridIcon, SearchIcon } from "./components/icons";
import { Overview } from "./components/Overview";
import { ResultPanel } from "./components/ResultPanel";
import { SettingsPanel } from "./components/SettingsPanel";
import { defaultSettings, isDefault } from "./layout";
import { useApp } from "./useApp";

export default function App() {
  const {
    state: { game: gameId, box, focused, query, dialog, spoken },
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
    caught,
    tracked,
    markCaught,
    theme,
    setTheme,
    setStage,
    setPanel,
  } = useApp();

  return (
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
              value={query}
              onChange={(e) => actions.type(e.target.value)}
              onFocus={actions.wakeSearch}
              // Escape puts the search to sleep and hands the arrow keys back.
              onKeyDown={(e) => {
                if (e.key !== "Escape" || !query) return;
                actions.sleepSearch();
                e.currentTarget.blur();
              }}
              placeholder="Search a Pokémon"
              aria-label="Search a Pokémon"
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
            className={`iconbtn gear${isDefault(settings) ? "" : " is-dirty"}`}
            onClick={actions.toggleSettings}
            aria-expanded={dialog === "settings"}
            aria-label="Settings"
          >
            <GearIcon />
          </button>
        </div>
      </header>

      {loading && <p className="loading">Loading {game.name}…</p>}

      {layout && (
        <main className="main">
          <div className="stage" ref={setStage}>
            <BoxGrid
              layout={layout}
              box={box}
              hit={hit}
              focused={focused}
              onFocus={actions.tapSlot}
              onNavigate={actions.goToBox}
              caught={caught}
              missing={tracking.missing}
              onMark={markCaught}
            />
            <BoxRail
              sections={layout.sections}
              box={box}
              run={runBoxes}
              done={tracked?.done ?? null}
              onNavigate={actions.goToBox}
            />
          </div>

          <aside className="panel" ref={setPanel}>
            {found ? (
              <ResultPanel
                result={found}
                gameName={game.name}
                onSelectBox={actions.selectBox}
                onSelectEntry={actions.selectEntry}
              />
            ) : focused ? (
              <Inspector
                layout={layout}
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

      {dialog === "settings" && options && (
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
          onClose={actions.closeDialog}
        />
      )}
    </div>
  );
}
