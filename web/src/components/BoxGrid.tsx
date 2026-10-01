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
import { CheckIcon } from "./icons";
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
  /** Entry ids marked caught, or null while tracking is off. */
  caught: ReadonlySet<string> | null;
  /** Plays down the caught slots, leaving what is missing. */
  missing: boolean;
  onMark: (entry: PlacedEntry) => void;
  onPoint: (slot: number) => void;
  onMove: (dx: number, dy: number) => void;
}

/** How long a press on a slot must be held to mark it caught. */
const HOLD_MS = 450;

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
  caught,
  missing,
  onMark,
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
  const slots = Array.from({ length: layout.box_size }, (_, i) => i + 1);

  // Dim the rest of a box that holds a match; a box without one stays as is.
  const matchesHere = hit != null && [...contents.values()].some((e) => hit.has(e.position));
  const caughtHere = caught && [...contents.values()].filter((e) => caught.has(e.id)).length;

  // A held press marks the slot; the click that follows its release is swallowed.
  const press = useRef<{ timer: number; x: number; y: number } | null>(null);
  const held = useRef(false);
  const letGo = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  const hold = (event: React.PointerEvent, entry: PlacedEntry | null) => {
    letGo();
    held.current = false;
    if (!caught || !entry || event.button !== 0) return;
    const timer = window.setTimeout(() => {
      press.current = null;
      held.current = true;
      navigator.vibrate?.(15);
      onMark(entry);
    }, HOLD_MS);
    press.current = { timer, x: event.clientX, y: event.clientY };
  };
  // A drag is a scroll or a swipe, not a hold.
  const drift = (event: React.PointerEvent) => {
    const p = press.current;
    if (p && Math.hypot(event.clientX - p.x, event.clientY - p.y) > 10) letGo();
  };

  return (
    <section className="box">
      <header className="box__head">
        <h2 className="box__number">Box {box}</h2>
        <div className="box__where">
          <span className="box__dex">{boxLabel(layout, box)}</span>
          <span className="box__count">
            {!section
              ? "empty"
              : caughtHere != null
                ? `${caughtHere} / ${contents.size} caught`
                : `${contents.size} / ${layout.box_size} filled`}
          </span>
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
          const got = entry != null && Boolean(caught?.has(entry.id));
          return (
            <button
              type="button"
              key={slot}
              className={
                "cell" +
                (entry ? "" : " cell--void") +
                (lit ? " cell--lit" : "") +
                (dim ? " cell--dim" : "") +
                (entry && focused?.position === entry.position ? " cell--focused" : "") +
                (got && missing ? " cell--got" : "")
              }
              style={{ gridRow: row, gridColumn: col }}
              onClick={() => {
                if (held.current) held.current = false;
                else onFocus(entry ?? null);
              }}
              onPointerDown={(e) => hold(e, entry ?? null)}
              onPointerMove={drift}
              onPointerUp={letGo}
              onPointerLeave={letGo}
              onPointerCancel={letGo}
              // A long press would otherwise open the browser's menu on the sprite.
              onContextMenu={caught && entry ? (e) => e.preventDefault() : undefined}
              data-slot={slot}
              tabIndex={slot === cursor ? 0 : -1}
              onFocus={() => onPoint(slot)}
              onKeyDown={onKeyDown}
              title={entry ? `Slot ${slot} — ${entry.display_name}` : `Slot ${slot}`}
              aria-label={
                entry
                  ? `${spokenName(entry.display_name)}, slot ${slot}${got ? ", caught" : ""}`
                  : `Slot ${slot}, empty`
              }
            >
              <span className="cell__slot">{slot}</span>
              {gender && (
                <span className={`cell__gender gender--${gender.toLowerCase()}`} aria-hidden="true">
                  {GENDER_SYMBOL[gender]}
                </span>
              )}
              {entry && <Sprite entry={entry} className="cell__sprite" alt="" />}
              {got && (
                <span className="cell__caught" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
