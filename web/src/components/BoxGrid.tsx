import { type KeyboardEvent, useEffect, useRef } from "react";
import { GENDER_SYMBOL, genderOf, spokenName } from "../format";
import {
  boxContents,
  boxLabel,
  gridCoords,
  type Layout,
  type PlacedEntry,
  sectionOf,
} from "../layout";
import { Sprite } from "./Sprite";

interface Props {
  layout: Layout;
  box: number;
  /** Positions a search matched. Null browses, so nothing is played down. */
  hit: Set<number> | null;
  focused: PlacedEntry | null;
  /** The slot the arrow keys are on. */
  cursor: number;
  onFocus: (entry: PlacedEntry | null) => void;
  onNavigate: (box: number) => void;
  onPoint: (slot: number) => void;
  onMove: (dx: number, dy: number) => void;
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/**
 * A whole PC box, so a slot can be matched against its neighbours on the game
 * screen. Cells are keyed by slot and reused as you page.
 */
export function BoxGrid({
  layout,
  box,
  hit,
  focused,
  cursor,
  onFocus,
  onNavigate,
  onPoint,
  onMove,
}: Props) {
  const grid = useRef<HTMLDivElement>(null);

  // Focus follows the cursor, but only while it is already in the box.
  useEffect(() => {
    const cell = grid.current?.querySelector<HTMLElement>(`[data-slot="${cursor}"]`);
    if (cell && grid.current!.contains(document.activeElement) && document.activeElement !== cell) {
      cell.focus();
    }
  }, [cursor, box]);

  const onKeyDown = (event: KeyboardEvent) => {
    const step = ARROWS[event.key];
    if (!step || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    onMove(...step);
  };

  const contents = boxContents(layout, box);
  const section = sectionOf(layout, box);
  const slots = Array.from({ length: 30 }, (_, i) => i + 1);

  // Dim the rest of a box that holds a match; a box without one stays as is.
  const matchesHere = hit != null && [...contents.values()].some((e) => hit.has(e.position));

  return (
    <section className="box">
      <header className="box__head">
        <h2 className="box__number">Box {box}</h2>
        <div className="box__where">
          <span className="box__dex">{boxLabel(layout, box)}</span>
          <span className="box__count">{section ? `${contents.size} / 30 filled` : "empty"}</span>
        </div>
        <div className="box__nav">
          <button
            type="button"
            onClick={() => onNavigate(box - 1)}
            disabled={box <= 1}
            aria-label="Previous box"
          >
            &lsaquo;
          </button>
          <button
            type="button"
            onClick={() => onNavigate(box + 1)}
            disabled={box >= layout.boxes}
            aria-label="Next box"
          >
            &rsaquo;
          </button>
        </div>
      </header>

      <div className="box__grid" ref={grid}>
        {slots.map((slot) => {
          const entry = contents.get(slot);
          const lit = entry != null && matchesHere && hit!.has(entry.position);
          const dim = entry != null && matchesHere && !hit!.has(entry.position);
          const { row, col } = gridCoords(slot);
          // Marked always: many sexes look identical in the sprite.
          const gender = entry ? genderOf(entry) : null;
          return (
            <button
              type="button"
              key={slot}
              className={
                "cell" +
                (entry ? "" : " cell--void") +
                (lit ? " cell--lit" : "") +
                (dim ? " cell--dim" : "") +
                (entry && focused?.position === entry.position ? " cell--focused" : "")
              }
              style={{ gridRow: row, gridColumn: col }}
              data-slot={slot}
              tabIndex={slot === cursor ? 0 : -1}
              onFocus={() => onPoint(slot)}
              onKeyDown={onKeyDown}
              onClick={() => onFocus(entry ?? null)}
              title={entry ? `Slot ${slot} — ${entry.display_name}` : `Slot ${slot}`}
              aria-label={
                entry ? `${spokenName(entry.display_name)}, slot ${slot}` : `Slot ${slot}, empty`
              }
            >
              <span className="cell__slot">{slot}</span>
              {gender && (
                <span className={`cell__gender gender--${gender.toLowerCase()}`} aria-hidden="true">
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
