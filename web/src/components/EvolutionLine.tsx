import { Fragment } from "react";
import { Sprite } from "./Sprite";
import { entryFor, type EvoNode, type EvoStep } from "../evolution";
import type { Layout, PlacedEntry } from "../types";

interface Props {
  layout: Layout;
  steps: EvoStep[];
  /** The form the panel is open on, so the line can say where you are. */
  form: string;
  onSelect: (entry: PlacedEntry) => void;
}

interface FaceProps {
  layout: Layout;
  node: EvoNode;
  here: boolean;
  onSelect: (entry: PlacedEntry) => void;
}

/**
 * One Pokemon in the line: its picture, its name, and a way to go to its slot.
 *
 * A target that is in this game is a button, because "where does Quagsire go"
 * is the question this whole app answers and it should not need a second
 * search. One that is not stays plain text - the name is still the answer to
 * what it evolves into.
 */
function Face({ layout, node, here, onSelect }: FaceProps) {
  const entry = entryFor(layout, node);
  const inner = (
    <>
      {entry ? (
        <Sprite entry={entry} className="evo__sprite" alt="" />
      ) : (
        <span className="evo__sprite evo__sprite--absent" aria-hidden="true" />
      )}
      <span className="evo__name">{node.name}</span>
    </>
  );

  const className = "evo__face" + (here ? " is-here" : "");
  if (!entry) return <span className={className}>{inner}</span>;
  return (
    <button
      className={className}
      onClick={() => onSelect(entry)}
      title={`Box ${entry.box} · slot ${entry.slot}`}
    >
      {inner}
    </button>
  );
}

/**
 * A form's evolution line, grouped by what each step starts from.
 *
 * Grouped because Eevee's line is eight steps out of one Pokemon, and eight
 * rows each beginning "Eevee" in a 340px column is a wall. The order is the
 * file's, which is the chain's, so a line reads from its first stage down.
 */
export function EvolutionLine({ layout, steps, form, onSelect }: Props) {
  if (steps.length === 0) return null;

  const groups: { from: EvoNode; steps: EvoStep[] }[] = [];
  for (const step of steps) {
    const last = groups[groups.length - 1];
    if (last && last.from.species === step.from.species &&
        last.from.form === step.from.form) {
      last.steps.push(step);
    } else {
      groups.push({ from: step.from, steps: [step] });
    }
  }

  const isHere = (node: EvoNode) => node.form === form ||
    (node.form === null && node.species === form);

  return (
    <div className="evo">
      <div className="eyebrow">Evolution</div>
      {groups.map((group, g) => (
        <Fragment key={g}>
          <Face
            layout={layout}
            node={group.from}
            here={isHere(group.from)}
            onSelect={onSelect}
          />
          <ul className="evo__steps">
            {group.steps.map((step, i) => (
              <li className="evo__step" key={i}>
                <Face
                  layout={layout}
                  node={step.to}
                  here={isHere(step.to)}
                  onSelect={onSelect}
                />
                {step.conditions.map((text, j) => (
                  <p className="evo__how" key={j}>
                    {text}
                  </p>
                ))}
              </li>
            ))}
          </ul>
        </Fragment>
      ))}
    </div>
  );
}
