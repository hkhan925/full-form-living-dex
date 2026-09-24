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
          {/* Under the name rather than in a block of its own: the evolution
              line is what the panel is read for, and three rows of numbers
              above it is a scroll every time. Box and slot stay because the
              grid they repeat sits above the panel, not beside it, once the
              window is narrow enough to stack. */}
          <p className="portrait__where">
            {/* Each fact holds together and the separators are the only places
                a narrow panel is allowed to break, so a long dex name wraps a
                whole fact down rather than splitting one in half. */}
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
