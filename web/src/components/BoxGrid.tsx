import { boxContents, gridCoords, type BoxWidth } from "../grid";
import type { Entry } from "../types";

interface Props {
  entries: Entry[];
  box: number;
  offsetBoxes: number;
  width: BoxWidth;
  highlight: Set<number>;
}

/**
 * Renders a whole PC box rather than a single slot.
 *
 * The point is confirmation, not just an answer: you are matching sprites
 * against a box on screen, so seeing the neighbours - "Ivysaur to the left,
 * Charmander to the right" - is what tells you the slot is the right one.
 */
export function BoxGrid({ entries, box, offsetBoxes, width, highlight }: Props) {
  const contents = boxContents(entries, box, offsetBoxes);
  const slots = Array.from({ length: 30 }, (_, i) => i + 1);

  return (
    <div className="box">
      <div className="box__header">
        <span className="box__title">Box {box}</span>
        <span className="box__count">{contents.size} / 30</span>
      </div>
      <div
        className="box__grid"
        style={{ gridTemplateColumns: `repeat(${width}, 1fr)` }}
      >
        {slots.map((slot) => {
          const entry = contents.get(slot);
          const isTarget = entry ? highlight.has(entry.position) : false;
          const { row, col } = gridCoords(slot, width);
          return (
            <div
              key={slot}
              className={
                "cell" +
                (isTarget ? " cell--target" : "") +
                (entry ? "" : " cell--empty")
              }
              style={{ gridRow: row, gridColumn: col }}
              title={
                entry
                  ? `Slot ${slot} — ${entry.display_name}`
                  : `Slot ${slot} — empty`
              }
            >
              <span className="cell__slot">{slot}</span>
              {entry && (
                <img
                  className="cell__sprite"
                  src={entry.sprite_url}
                  alt={entry.display_name}
                  loading="lazy"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
