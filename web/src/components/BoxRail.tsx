import { useRef } from "react";
import type { Section } from "../layout";

interface Props {
  sections: Section[];
  /** The box on screen. */
  box: number;
  /** Boxes a search run touches, so a span reads before you page into it. */
  run: Set<number>;
  /** Boxes whose every slot is caught, while tracking is on. */
  done: Set<number> | null;
  /** Caught slots in each dex, while tracking is on. */
  caught: Map<string, number> | null;
  onNavigate: (box: number) => void;
}

/** Every box in the game as one strip, banded by dex and weighted by size. */
export function BoxRail({ sections, box, run, done, caught, onNavigate }: Props) {
  const filled = sections.filter((s) => s.entries > 0);
  const pressed = useRef(false);

  // A tick can be a few pixels wide on a phone, so a press anywhere on the
  // rail goes to the nearest box, and sliding along it pages as you go.
  const nearest = (rail: HTMLElement, x: number) => {
    let best = 0;
    let bestGap = Infinity;
    rail.querySelectorAll<HTMLElement>(".rail__tick").forEach((tick) => {
      const { left, right } = tick.getBoundingClientRect();
      const gap = Math.max(left - x, x - right, 0);
      if (gap < bestGap) {
        bestGap = gap;
        best = Number(tick.dataset.box);
      }
    });
    return best;
  };

  const follow = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pressed.current) return;
    const n = nearest(event.currentTarget, event.clientX);
    if (n && n !== box) onNavigate(n);
  };

  return (
    <div
      className="rail"
      onPointerDown={(e) => {
        pressed.current = e.button === 0;
      }}
      onPointerMove={follow}
      onPointerUp={(e) => {
        follow(e);
        pressed.current = false;
      }}
      // A vertical drag scrolls the page instead, and cancels the press.
      onPointerCancel={() => {
        pressed.current = false;
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") pressed.current = false;
      }}
    >
      {filled.map((section) => {
        const count = section.end_box - section.start_box + 1;
        const boxes = Array.from({ length: count }, (_, i) => section.start_box + i);
        return (
          <div className="rail__band" style={{ flexGrow: count }} key={section.dex}>
            <div className="rail__ticks">
              {boxes.map((n) => (
                <button
                  type="button"
                  key={n}
                  data-box={n}
                  className={
                    `rail__tick${n === box ? " is-here" : run.has(n) ? " is-run" : ""}` +
                    (done?.has(n) ? " is-done" : "")
                  }
                  onClick={() => onNavigate(n)}
                  aria-label={`Box ${n}${done?.has(n) ? ", caught" : ""}`}
                  aria-current={n === box ? "true" : undefined}
                  title={`Box ${n}`}
                >
                  <span className="rail__bar" />
                </button>
              ))}
            </div>
            <div className="rail__underline" />
            <div className="rail__meta">
              <span className="rail__label">{section.label}</span>
              {/* The game at a glance on a phone, where the overview panel is hidden. */}
              <span className="rail__count">
                {caught ? `${caught.get(section.dex) ?? 0} / ${section.entries}` : section.entries}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
