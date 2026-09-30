import type { Progress } from "../caught";
import type { Layout } from "../layout";

interface Props {
  layout: Layout;
  gameName: string;
  /** Null while tracking is off. */
  tracked: Progress | null;
  onSelectBox: (box: number) => void;
}

/** The game at a glance, until a slot is tapped: totals and where each dex starts. */
export function Overview({ layout, gameName, tracked, onSelectBox }: Props) {
  const boxRange = (start: number, end: number) =>
    start === end ? `box ${start}` : `boxes ${start}–${end}`;

  return (
    <div className="panel__body overview">
      <div>
        <div className="eyebrow">{gameName}</div>
        <div className="overview__totals">
          <div className="overview__total">
            <span className="overview__number">{layout.entries.length.toLocaleString()}</span>
            <span className="eyebrow">slots</span>
          </div>
          <div className="overview__total">
            <span className="overview__number">{layout.boxes}</span>
            <span className="eyebrow">boxes</span>
          </div>
          {tracked && (
            <div className="overview__total">
              <span className="overview__number">{tracked.total.toLocaleString()}</span>
              <span className="eyebrow">caught</span>
            </div>
          )}
        </div>
      </div>

      {layout.sections.length > 1 && (
        <ol className="overview__dexes">
          {layout.sections.map((s) => (
            <li key={s.dex}>
              <button
                type="button"
                className="overview__dex"
                onClick={() => onSelectBox(s.start_box)}
              >
                <span className="overview__label">{s.label}</span>
                <span className="overview__where">
                  {boxRange(s.start_box, s.end_box)} ·{" "}
                  {tracked ? `${tracked.dexes.get(s.dex) ?? 0} / ${s.entries}` : s.entries}
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
