import { Sprite } from "./Sprite";
import { genderOf, GENDER_SYMBOL, spokenName } from "../format";
import {
  boxContents,
  gridCoords,
  sectionOf,
  type BoxWidth,
  type Layout,
  type PlacedEntry,
} from "../layout";

interface Props {
  layout: Layout;
  box: number;
  width: BoxWidth;
  /** Positions a search matched. Null browses, so nothing is played down. */
  hit: Set<number> | null;
  focused: PlacedEntry | null;
  onFocus: (entry: PlacedEntry | null) => void;
  onNavigate: (box: number) => void;
}

/**
 * A whole PC box, so a slot can be matched against its neighbours on the game
 * screen. Cells are keyed by slot and reused as you page.
 */
export function BoxGrid({
  layout,
  box,
  width,
  hit,
  focused,
  onFocus,
  onNavigate,
}: Props) {
  const contents = boxContents(layout, box);
  const section = sectionOf(layout, box);
  const slots = Array.from({ length: 30 }, (_, i) => i + 1);

  // Dim the rest of a box that holds a match; a box without one stays as is.
  const matchesHere =
    hit != null && [...contents.values()].some((e) => hit.has(e.position));

  return (
    <section className="box">
      <header className="box__head">
        <h2 className="box__number">Box {box}</h2>
        <div className="box__where">
          <span className="box__dex">
            {section?.label ?? "Offset"}
          </span>
          <span className="box__count">
            {section ? `${contents.size} / 30 filled` : "empty"}
          </span>
        </div>
        <div className="box__nav">
          <button
            onClick={() => onNavigate(box - 1)}
            disabled={box <= 1}
            aria-label="Previous box"
          >
            &lsaquo;
          </button>
          <button
            onClick={() => onNavigate(box + 1)}
            disabled={box >= layout.boxes}
            aria-label="Next box"
          >
            &rsaquo;
          </button>
        </div>
      </header>

      <div
        className="box__grid"
        style={{ gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))` }}
      >
        {slots.map((slot) => {
          const entry = contents.get(slot);
          const lit = entry != null && matchesHere && hit!.has(entry.position);
          const dim = entry != null && matchesHere && !hit!.has(entry.position);
          const { row, col } = gridCoords(slot, width);
          // Marked always: many sexes look identical in the sprite.
          const gender = entry ? genderOf(entry) : null;
          return (
            <button
              key={slot}
              className={
                "cell" +
                (entry ? "" : " cell--void") +
                (lit ? " cell--lit" : "") +
                (dim ? " cell--dim" : "") +
                (entry && focused?.position === entry.position
                  ? " cell--focused"
                  : "")
              }
              style={{ gridRow: row, gridColumn: col }}
              onClick={() => onFocus(entry ?? null)}
              title={entry ? `Slot ${slot} — ${entry.display_name}` : `Slot ${slot}`}
              aria-label={
                entry ? `${spokenName(entry.display_name)}, slot ${slot}` : `Slot ${slot}, empty`
              }
            >
              <span className="cell__slot">{slot}</span>
              {gender && (
                <span
                  className={`cell__gender gender--${gender.toLowerCase()}`}
                  aria-hidden="true"
                >
                  {GENDER_SYMBOL[gender]}
                </span>
              )}
              {entry && <Sprite entry={entry} className="cell__sprite" alt="" />}
            </button>
          );
        })}
      </div>
    </section>
  );
}
