import { useState } from "react";
import { Sprite } from "./Sprite";
import { gridCoords, type BoxWidth } from "../grid";
import { boxContents } from "../layout";
import { DEX_LABELS, type Layout, type PlacedEntry } from "../types";

interface Props {
  layout: Layout;
  box: number;
  boxCount: number;
  width: BoxWidth;
  highlight: Set<number>;
  onNavigate: (box: number) => void;
}

/** Which dex section a box belongs to, if any - offset boxes belong to none. */
function sectionFor(layout: Layout, box: number) {
  return layout.sections.find(
    (s) => s.entries > 0 && box >= s.start_box && box <= s.end_box,
  );
}

/**
 * Renders a whole PC box rather than a single slot, and lets you page through
 * every box in the game.
 *
 * The point is confirmation, not just an answer: you are matching sprites
 * against a box on screen, so seeing the neighbours - "Ivysaur to the left,
 * Charmander to the right" - is what tells you the slot is the right one.
 */
export function BoxGrid({
  layout,
  box,
  boxCount,
  width,
  highlight,
  onNavigate,
}: Props) {
  const [focused, setFocused] = useState<PlacedEntry | null>(null);
  const contents = boxContents(layout, box);
  const slots = Array.from({ length: 30 }, (_, i) => i + 1);
  const section = sectionFor(layout, box);

  const go = (next: number) => {
    setFocused(null);
    onNavigate(next);
  };

  return (
    <div className="box">
      <div className="box__header">
        <button
          className="box__nav"
          onClick={() => go(box - 1)}
          disabled={box <= 1}
          aria-label="Previous box"
        >
          ‹
        </button>
        <div className="box__ident">
          <span className="box__title">Box {box}</span>
          <span className="box__where">
            {section
              ? `${DEX_LABELS[section.dex] ?? section.dex} · ${contents.size}/30`
              : "empty — offset"}
          </span>
        </div>
        <button
          className="box__nav"
          onClick={() => go(box + 1)}
          disabled={box >= boxCount}
          aria-label="Next box"
        >
          ›
        </button>
      </div>

      <div
        className="box__grid"
        style={{ gridTemplateColumns: `repeat(${width}, 1fr)` }}
      >
        {slots.map((slot) => {
          const entry = contents.get(slot);
          const isTarget = entry ? highlight.has(entry.position) : false;
          const isFocused = entry != null && focused?.position === entry.position;
          const { row, col } = gridCoords(slot, width);
          return (
            <button
              key={slot}
              className={
                "cell" +
                (isTarget ? " cell--target" : "") +
                (isFocused ? " cell--focused" : "") +
                (entry ? "" : " cell--empty")
              }
              style={{ gridRow: row, gridColumn: col }}
              onClick={() => setFocused(entry ?? null)}
              title={entry ? `Slot ${slot} — ${entry.display_name}` : `Slot ${slot}`}
            >
              <span className="cell__slot">{slot}</span>
              {entry && <Sprite entry={entry} className="cell__sprite" />}
            </button>
          );
        })}
      </div>

      <div className="box__caption">
        {focused ? (
          <>
            <strong>{focused.display_name}</strong>
            <span>
              slot {focused.slot} · {DEX_LABELS[focused.dex] ?? focused.dex} #
              {focused.dex_no}
            </span>
          </>
        ) : (
          <span className="box__hint">
            Tap a slot to identify it · box {box} of {boxCount}
          </span>
        )}
      </div>

      <input
        className="box__slider"
        type="range"
        min={1}
        max={boxCount}
        value={box}
        onChange={(e) => go(Number(e.target.value))}
        aria-label="Jump to box"
      />
    </div>
  );
}
