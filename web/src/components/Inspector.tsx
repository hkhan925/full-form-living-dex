import { useEffect, useState } from "react";
import { EvolutionLine } from "./EvolutionLine";
import { FormLabel } from "./FormLabel";
import { Sprite } from "./Sprite";
import { loadEvolutions, lineOf, type Evolutions } from "../evolution";
import { bulbapediaUrl, formLabel, plural, spanLabel } from "../format";
import { runOf, type Layout, type PlacedEntry } from "../layout";

interface Props {
  layout: Layout;
  entry: PlacedEntry | null;
  box: number;
  onSelectEntry: (entry: PlacedEntry) => void;
}

/** What is in the tapped slot: name, position, evolution line, the run. */
export function Inspector({ layout, entry, box, onSelectEntry }: Props) {
  // Retried on each new selection until it loads; see loadEvolutions.
  const [evolutions, setEvolutions] = useState<Evolutions | null>(null);
  useEffect(() => {
    if (!entry || evolutions) return;
    let live = true;
    loadEvolutions().then((data) => {
      if (live && data) setEvolutions(data);
    });
    return () => {
      live = false;
    };
  }, [evolutions, entry]);

  if (!entry) {
    return <p className="panel__empty">Tap a slot in box {box}.</p>;
  }

  const form = formLabel(entry.display_name);
  const dex = layout.sections.find((s) => s.dex === entry.dex)?.label ?? entry.dex;
  const run = runOf(layout, entry);
  const steps = evolutions ? lineOf(evolutions, entry.form, layout.game) : [];

  return (
    <div className="panel__body">
      <div className="portrait">
        <Sprite entry={entry} className="portrait__sprite" alt="" />
        <div className="portrait__ident">
          <h2 className="portrait__name">
            <a
              className="portrait__link"
              href={bulbapediaUrl(entry.species_name)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {entry.species_name}
            </a>
          </h2>
          {form && <FormLabel label={form} className="portrait__form" />}
          {/* Each fact wraps as a whole on a narrow panel. */}
          <p className="portrait__where">
            <span className="portrait__fact">Box {entry.box} ·</span>{" "}
            <span className="portrait__fact">
              Slot <span className="portrait__key">{entry.slot}</span> ·
            </span>{" "}
            <span className="portrait__fact">
              {dex} #{entry.dex_no}
            </span>
          </p>
        </div>
      </div>

      <EvolutionLine layout={layout} steps={steps} current={entry} onSelect={onSelectEntry} />

      {run.length > 1 && (
        <div className="run">
          <div className="eyebrow">{plural(run.length, "form")} here</div>
          <div className="run__span">{spanLabel(run[0], run[run.length - 1])}</div>
        </div>
      )}
    </div>
  );
}
