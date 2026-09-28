import type { Section } from "../layout";

interface Props {
  sections: Section[];
  /** The box on screen. */
  box: number;
  /** Boxes a search run touches, so a span reads before you page into it. */
  run: Set<number>;
  onNavigate: (box: number) => void;
}

/** Every box in the game as one strip, banded by dex and weighted by size. */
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
