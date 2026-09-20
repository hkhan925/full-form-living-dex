import { Sprite } from "./Sprite";
import { entryFor, stagesOf, type EvoStep } from "../evolution";
import type { Layout, PlacedEntry } from "../types";

interface Props {
  layout: Layout;
  steps: EvoStep[];
  /** The entry the panel is open on, so the line can say where you are. */
  current: PlacedEntry;
  onSelect: (entry: PlacedEntry) => void;
}

/**
 * A form's evolution line as numbered stages, each Pokemon named once.
 *
 * The number carries the structure, which is what lets the list stay flat. A
 * branch is two rows sharing a number - Gardevoir and Gallade are both 3 - and
 * a line read from any point in it looks the same, so tapping Talonflame shows
 * what tapping Fletchling shows.
 *
 * A Pokemon that is in this game is a button to its slot, because "where does
 * Quagsire go" is the question this whole app answers and it should not need a
 * second search. One that is not stays plain text.
 */
export function EvolutionLine({ layout, steps, current, onSelect }: Props) {
  const stages = stagesOf(steps);
  if (stages.length === 0) return null;

  return (
    <div className="evo">
      <div className="eyebrow">Evolution</div>
      <ol className="evo__stages">
        {stages.map(({ node, stage, conditions }, i) => {
          const entry = entryFor(layout, node);
          // Which slot a node lands on is the same question as which slot you
          // are on, so both are asked the same way. Matching on the node
          // instead marks two rows at once: a node with no form of its own
          // matches its species, and Alolan Raichu is a Raichu.
          const here = entry != null && entry.position === current.position;
          const face = (
            <>
              <span className="evo__num">{stage}</span>
              {entry ? (
                <Sprite entry={entry} className="evo__sprite" alt="" />
              ) : (
                <span
                  className="evo__sprite evo__sprite--absent"
                  aria-hidden="true"
                />
              )}
              <span className="evo__name">{node.name}</span>
            </>
          );
          const className = "evo__face" + (here ? " is-here" : "");

          return (
            <li className="evo__stage" key={i}>
              {entry ? (
                <button
                  className={className}
                  onClick={() => onSelect(entry)}
                  title={`Box ${entry.box} · slot ${entry.slot}`}
                >
                  {face}
                </button>
              ) : (
                <span className={className}>{face}</span>
              )}
              {conditions.map((text, j) => (
                <p className="evo__how" key={j}>
                  {text}
                </p>
              ))}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
