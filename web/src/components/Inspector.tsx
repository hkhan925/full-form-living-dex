import { useEffect, useState } from "react";
import { EvolutionLine } from "./EvolutionLine";
import { FormLabel } from "./FormLabel";
import { Sprite } from "./Sprite";
import { bulbapediaUrl } from "../bulbapedia";
import { loadEvolutions, lineOf, type Evolutions } from "../evolution";
import { formLabel, plural, spanLabel } from "../format";
import type { Layout, PlacedEntry } from "../types";
import { DEX_LABELS } from "../types";
import { runOf } from "../layout";

interface Props {
  layout: Layout;
  entry: PlacedEntry | null;
  box: number;
  onSelectEntry: (entry: PlacedEntry) => void;
}

/**
 * What is in the slot you tapped.
 *
 * With nothing selected it stays out of the way rather than filling itself with
 * something to say - the box beside it is the content.
 */
export function Inspector({ layout, entry, box, onSelectEntry }: Props) {
  // Fetched on the first slot tapped rather than with the catalogue: it is a
  // chunk of its own and nobody who only browses the grid ever pays for it,
  // which is why the empty panel is a reason to wait rather than a moment to
  // get ahead. Retried on each new selection until it lands, because this
  // component does not unmount between slots - a fetch that failed once would
  // otherwise stay failed for the rest of the session.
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
  const dex = DEX_LABELS[entry.dex] ?? entry.dex;
  const run = runOf(layout, entry);
  const steps = evolutions ? lineOf(evolutions, entry.form, layout.game) : [];

  return (
    <div className="panel__body">
      <div className="portrait">
        <Sprite entry={entry} className="portrait__sprite" alt="" />
        <div className="portrait__ident">
          <h2 className="portrait__name">
            {/* Opened elsewhere: you are holding this against a game screen,
                and following the link should not cost you the box you are on. */}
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
        </div>
      </div>

      <dl className="facts">
        <div className="facts__row">
          <dt>Box</dt>
          <dd>{entry.box}</dd>
        </div>
        <div className="facts__row">
          <dt>Slot</dt>
          <dd className="facts__key">{entry.slot}</dd>
        </div>
        <div className="facts__row">
          <dt>{dex}</dt>
          <dd>#{entry.dex_no}</dd>
        </div>
      </dl>

      <EvolutionLine
        layout={layout}
        steps={steps}
        current={entry}
        onSelect={onSelectEntry}
      />

      {run.length > 1 && (
        <div className="run">
          <div className="eyebrow">{plural(run.length, "form")} here</div>
          <div className="run__span">
            {spanLabel(run[0], run[run.length - 1])}
          </div>
        </div>
      )}
    </div>
  );
}
