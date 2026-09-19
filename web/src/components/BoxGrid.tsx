import { Sprite } from "./Sprite";
import { genderOf, GENDER_SYMBOL } from "../gender";
import { gridCoords, type BoxWidth } from "../grid";
import { boxContents } from "../layout";
import { DEX_LABELS, type Layout, type PlacedEntry } from "../types";

interface Props {
  layout: Layout;
  box: number;
  boxCount: number;
  width: BoxWidth;
  /** Positions a search matched. Null browses, so nothing is played down. */
  hit: Set<number> | null;
  focused: PlacedEntry | null;
  onFocus: (entry: PlacedEntry | null) => void;
  onNavigate: (box: number) => void;
}

/** Which dex a box belongs to. Offset boxes belong to none. */
function sectionFor(layout: Layout, box: number) {
  return layout.sections.find(
    (s) => s.entries > 0 && box >= s.start_box && box <= s.end_box,
  );
}

/**
 * A whole PC box, because the answer you need is where a slot sits among its
 * neighbours - you are matching this against a box on a screen in front of you.
 *
 * Cells are keyed by slot so paging between boxes re-renders them in place.
 * That reuse is what Sprite is written to survive; keying by anything that
 * changes per box would remount them and undo it.
 */
export function BoxGrid({
  layout,
  box,
  boxCount,
  width,
  hit,
  focused,
  onFocus,
  onNavigate,
}: Props) {
  const contents = boxContents(layout, box);
  const section = sectionFor(layout, box);
  const slots = Array.from({ length: 30 }, (_, i) => i + 1);

  // Playing the rest of the box down is what makes a match stand out among its
  // neighbours. A box holding no match has nothing to stand out from, so it
  // stays at full strength rather than greying out a box you are paging past.
  const matchesHere =
    hit != null && [...contents.values()].some((e) => hit.has(e.position));

  // Paging clears the focused slot, but that is the caller's job: onFocus here
  // means a slot was tapped, and paging is not that.

  return (
    <section className="box">
      <header className="box__head">
        <h2 className="box__number">Box {box}</h2>
        <div className="box__where">
          <span className="box__dex">
            {section ? (DEX_LABELS[section.dex] ?? section.dex) : "Offset"}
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
            disabled={box >= boxCount}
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
          // Marked whether or not the picture shows it. Half of these look
          // identical to their opposite sex, and which half is not something
          // you should have to remember.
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
