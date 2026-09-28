import type { CSSProperties } from "react";
import type { Game } from "../catalog";

/** Each version's name in its own colour, e.g. Ruby in red and Sapphire in blue. */
export function GameTitle({ game }: { game: Game }) {
  const parts = game.name.split(" / ");
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && " / "}
          <span className="version" style={{ color: `var(--ver-${game.versions[i]})` }}>
            {part}
          </span>
        </span>
      ))}
    </>
  );
}

/** The first and last version's colours, for tinting a tile. */
export function versionTint(game: Game): CSSProperties {
  return {
    "--tint-a": `var(--ver-${game.versions[0]})`,
    "--tint-b": `var(--ver-${game.versions.at(-1)})`,
  } as CSSProperties;
}
