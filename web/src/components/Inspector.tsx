import { useEffect, useState } from "react";
import { EvolutionLine } from "./EvolutionLine";
import { FormLabel } from "./FormLabel";
import { Sprite } from "./Sprite";
import { loadEvolutions, lineOf, type Evolutions } from "../evolution";
import { bulbapediaUrl, formLabel, plural, spanLabel } from "../format";
import { runOf, type Layout, type PlacedEntry } from "../layout";

interface Props {
  layout: Layout;
  entry: PlacedEntry;
  onSelectEntry: (entry: PlacedEntry) => void;
}

/** What is in the tapped slot: name, dex number, evolution line, the run. */
export function Inspector({ layout, entry, onSelectEntry }: Props) {
  // Retried on each new selection until it loads; see loadEvolutions.
  const [evolutions, setEvolutions] = useState<Evolutions | null>(null);
  useEffect(() => {
    if (evolutions) return;
    let live = true;
    loadEvolutions().then((data) => {
      if (live && data) setEvolutions(data);
    });
    return () => {
      live = false;
    };
  }, [evolutions, entry]);

  const form = formLabel(entry.display_name);
  const dex = layout.sections.find((s) => s.dex === entry.dex)?.label ?? entry.dex;
  const run = runOf(layout, entry);
  const steps = evolutions ? lineOf(evolutions, entry.form, layout.game) : [];

  return (
    <div className="panel__body">
      <div className="portrait">
        {/* Mirrors the tapped cell's corner. */}
        <span className="portrait__slot">
          <span className="sr-only">Slot </span>
          {entry.slot}
        </span>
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
          <p className="portrait__dex">
            {dex}
            {entry.dex_no !== null && ` #${entry.dex_no}`}
          </p>
        </div>
      </div>

      <EvolutionLine layout={layout} steps={steps} current={entry} onSelect={onSelectEntry} />

      {/* Within one box the grid already shows the run. */}
      {run[0].box !== run[run.length - 1].box && (
        <div className="run">
          <div className="eyebrow">{plural(run.length, "form")} here</div>
          <div className="run__span">{spanLabel(run[0], run[run.length - 1])}</div>
        </div>
      )}
    </div>
  );
}
