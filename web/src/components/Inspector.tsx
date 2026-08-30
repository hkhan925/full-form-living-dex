import { Sprite } from "./Sprite";
import { formLabel, plural, spanLabel, titleise } from "../format";
import type { Layout, PlacedEntry } from "../types";
import { DEX_LABELS } from "../types";
import { runOf } from "../layout";

interface Props {
  layout: Layout;
  entry: PlacedEntry | null;
  box: number;
}

/**
 * What is in the slot you tapped.
 *
 * With nothing selected it stays out of the way rather than filling itself with
 * something to say - the box beside it is the content.
 */
export function Inspector({ layout, entry, box }: Props) {
  if (!entry) {
    return <p className="panel__empty">Tap a slot in box {box}.</p>;
  }

  const form = formLabel(entry.display_name);
  const dex = DEX_LABELS[entry.dex] ?? entry.dex;
  const run = runOf(layout, entry);

  return (
    <div className="panel__body">
      <div className="portrait">
        <Sprite entry={entry} className="portrait__sprite" alt="" />
        <div className="portrait__ident">
          <h2 className="portrait__name">{titleise(entry.species)}</h2>
          {form && <p className="portrait__form">{form}</p>}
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
