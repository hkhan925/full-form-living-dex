import { useState } from "react";
import { boxContents, gridCoords, type BoxWidth } from "../grid";
import type { Entry, Section } from "../types";
import { DEX_LABELS } from "../types";

interface Props {
  entries: Entry[];
  sections: Section[];
  box: number;
  boxCount: number;
  offsetBoxes: number;
  width: BoxWidth;
  highlight: Set<number>;
  onNavigate: (box: number) => void;
}

/** Which dex section a box belongs to, if any - offset boxes belong to none. */
function sectionFor(sections: Section[], box: number, offsetBoxes: number) {
  return sections.find(
    (s) => box >= s.start_box + offsetBoxes && box <= s.end_box + offsetBoxes,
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
  entries,
  sections,
  box,
  boxCount,
  offsetBoxes,
  width,
  highlight,
  onNavigate,
}: Props) {
  const [focused, setFocused] = useState<Entry | null>(null);
  const contents = boxContents(entries, box, offsetBoxes);
  const slots = Array.from({ length: 30 }, (_, i) => i + 1);
  const section = sectionFor(sections, box, offsetBoxes);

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
            {section ? (
              <>
                {DEX_LABELS[section.dex] ?? section.dex} · {contents.size}/30
              </>
            ) : (
              "empty — offset"
            )}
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
              {entry && (
                <img
                  className="cell__sprite"
                  src={entry.sprite_url}
                  alt={entry.display_name}
                  loading="lazy"
                />
              )}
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
