import type { Catalog } from "../catalog";
import { type EvoStep, entryFor, pictureFor, stagesOf } from "../evolution";
import type { Layout, PlacedEntry } from "../layout";
import { Sprite } from "./Sprite";

interface Props {
  layout: Layout;
  catalog: Catalog;
  steps: EvoStep[];
  /** The entry the panel is open on, so the line can say where you are. */
  current: PlacedEntry;
  onSelect: (entry: PlacedEntry) => void;
}

/**
 * A form's evolution line as numbered stages. A Pokémon with a slot links to
 * it; one the game holds but settings leave out keeps its picture as plain text.
 */
export function EvolutionLine({ layout, catalog, steps, current, onSelect }: Props) {
  const stages = stagesOf(steps);
  if (stages.length === 0) return null;

  return (
    <div className="evo">
      <div className="eyebrow">Evolution</div>
      <ol className="evo__stages">
        {stages.map(({ node, stage, conditions }, i) => {
          const entry = entryFor(layout, node);
          const picture = entry ?? pictureFor(catalog, node);
          // Compared by position: a formless node matches every form of its
          // species, so comparing nodes would mark two rows.
          const here = entry != null && entry.position === current.position;
          const face = (
            <>
              <span className="evo__num">{stage}</span>
              {picture ? (
                <Sprite entry={picture} className="evo__sprite" alt="" />
              ) : (
                <span className="evo__sprite evo__sprite--absent" aria-hidden="true" />
              )}
              <span className="evo__name">{node.name}</span>
            </>
          );
          const className = `evo__face${here ? " is-here" : ""}`;

          return (
            <li className="evo__stage" key={i}>
              {entry ? (
                <button
                  type="button"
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
