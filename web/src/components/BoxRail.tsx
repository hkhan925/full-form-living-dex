import type { LaidOutSection } from "../types";

interface Props {
  sections: LaidOutSection[];
  /** The box on screen. */
  box: number;
  /** Boxes a search run touches, so a span reads before you page into it. */
  run: Set<number>;
  onNavigate: (box: number) => void;
}

/**
 * Every box in the game as one strip, banded by dex.
 *
 * The point is proportion: how much of the game each dex is, and where you are
 * inside it. Sections are flex-weighted by box count so the bands stay true,
 * and ticks are capped in width so Legends Z-A's 16 boxes do not render as
 * slabs next to Scarlet/Violet's 41.
 */
export function BoxRail({ sections, box, run, onNavigate }: Props) {
  const filled = sections.filter((s) => s.entries > 0);

  return (
    <div className="rail">
      {filled.map((section) => {
        const count = section.end_box - section.start_box + 1;
        const boxes = Array.from(
          { length: count },
          (_, i) => section.start_box + i,
        );
        return (
          <div className="rail__band" style={{ flexGrow: count }} key={section.dex}>
            <div className="rail__ticks">
              {boxes.map((n) => (
                <button
                  key={n}
                  className={
                    "rail__tick" +
                    (n === box ? " is-here" : run.has(n) ? " is-run" : "")
                  }
                  onClick={() => onNavigate(n)}
                  aria-label={`Box ${n}`}
                  aria-current={n === box ? "true" : undefined}
                  title={`Box ${n}`}
                >
                  <span className="rail__bar" />
                </button>
              ))}
            </div>
            <div className="rail__underline" />
            <div className="rail__label">{section.label}</div>
          </div>
        );
      })}
    </div>
  );
}
