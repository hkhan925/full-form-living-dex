import { Sprite } from "./Sprite";
import { entryFor, stagesOf, type EvoNode, type EvoStep } from "../evolution";
import type { Layout, PlacedEntry } from "../types";

interface Props {
  layout: Layout;
  steps: EvoStep[];
  /** The entry the panel is open on, so the line can say where you are. */
  species: string;
  form: string;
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
export function EvolutionLine({ layout, steps, species, form, onSelect }: Props) {
  const stages = stagesOf(steps);
  if (stages.length === 0) return null;

  const isHere = (node: EvoNode) =>
    node.form ? node.form === form : node.species === species;

  return (
    <div className="evo">
      <div className="eyebrow">Evolution</div>
      <ol className="evo__stages">
        {stages.map(({ node, stage, conditions }, i) => {
          const entry = entryFor(layout, node);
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
          const className = "evo__face" + (isHere(node) ? " is-here" : "");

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
