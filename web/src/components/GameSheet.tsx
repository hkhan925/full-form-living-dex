import { GAMES, type Game, type GameId } from "../catalog";
import { useModal } from "../useModal";
import { GameTitle, versionTint } from "./GameTitle";

interface Props {
  current: GameId;
  onPick: (game: GameId) => void;
  onClose: () => void;
}

const groups = GAMES.reduce<[string | undefined, Game[]][]>((groups, game) => {
  const last = groups.at(-1);
  if (last && last[0] === game.generation && game.generation) last[1].push(game);
  else groups.push([game.generation, [game]]);
  return groups;
}, []);

/** Every game as a tile, grouped by generation; HOME on its own. */
export function GameSheet({ current, onPick, onClose }: Props) {
  const dialog = useModal(onClose);

  return (
    <div className="modal">
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Escape closes it through useModal */}
      <div className="scrim" onClick={onClose} />
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Game"
        tabIndex={-1}
        ref={dialog}
      >
        <header className="sheet__head">
          <h2 className="sheet__title">Game</h2>
          <button
            type="button"
            className="settings__close"
            onClick={onClose}
            aria-label="Close games"
          >
            &times;
          </button>
        </header>
        {groups.map(([generation, games]) => (
          <section
            key={generation ?? games[0].id}
            className="sheet__gen"
            aria-label={generation ? `Generation ${generation}` : games[0].name}
          >
            {generation && <h3 className="sheet__era">Gen {generation}</h3>}
            <div className="sheet__tiles">
              {games.map((g) => (
                <button
                  type="button"
                  key={g.id}
                  className={`sheet__tile${g.id === current ? " is-active" : ""}`}
                  aria-current={g.id === current ? "true" : undefined}
                  // The coloured spans would otherwise split the spoken name.
                  aria-label={g.name}
                  style={versionTint(g)}
                  onClick={() => onPick(g.id)}
                >
                  <GameTitle game={g} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
