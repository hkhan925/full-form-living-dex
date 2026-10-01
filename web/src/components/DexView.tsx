import { memo, useEffect, useMemo, useRef } from "react";
import type { Progress } from "../caught";
import { BOX_SIZE, boxLabel, dexRange, type Layout, type PlacedEntry } from "../layout";
import { Sprite } from "./Sprite";

interface Props {
  layout: Layout;
  /** The box the box view is on. */
  box: number;
  /** Positions a search matched. */
  hit: Set<number> | null;
  /** Entry ids marked caught, or null while tracking is off. */
  caught: ReadonlySet<string> | null;
  tracked: Progress | null;
  onSelectEntry: (entry: PlacedEntry) => void;
  onSelectBox: (box: number) => void;
}

const SLOTS = Array.from({ length: BOX_SIZE }, (_, i) => i + 1);

/**
 * Every box in the game drawn small, banded by dex. A box is one tab stop; a
 * tap lands on the slot under it.
 */
export const DexView = memo(function DexView({
  layout,
  box,
  hit,
  caught,
  tracked,
  onSelectEntry,
  onSelectBox,
}: Props) {
  const root = useRef<HTMLDivElement>(null);

  const boxes = useMemo(() => {
    const map = new Map<number, Map<number, PlacedEntry>>();
    for (const entry of layout.entries) {
      if (!map.has(entry.box)) map.set(entry.box, new Map());
      map.get(entry.box)!.set(entry.slot, entry);
    }
    return map;
  }, [layout]);

  // Opens on the box the box view was on, and only then.
  const opening = useRef(box);
  useEffect(() => {
    root.current?.querySelector<HTMLElement>(`[data-box="${opening.current}"]`)?.focus();
  }, []);

  const pick = (n: number, target: EventTarget) => {
    const slot = target instanceof Element && target.closest<HTMLElement>("[data-slot]");
    const entry = slot ? boxes.get(n)?.get(Number(slot.dataset.slot)) : undefined;
    if (entry) onSelectEntry(entry);
    else onSelectBox(n);
  };

  return (
    <div className="dex" ref={root}>
      {layout.sections
        .filter((s) => s.entries > 0)
        .map((section) => (
          <section className="dex__section" key={section.dex}>
            <h2 className="dex__head">
              <span className="dex__label">{section.label}</span>
              <span className="dex__count">
                {tracked
                  ? `${tracked.dexes.get(section.dex) ?? 0} / ${section.entries}`
                  : section.entries}
              </span>
            </h2>
            <div className="dex__boxes">
              {Array.from(
                { length: section.end_box - section.start_box + 1 },
                (_, i) => section.start_box + i,
              ).map((n) => {
                const contents = boxes.get(n);
                const done = tracked?.done.has(n);
                return (
                  <button
                    type="button"
                    key={n}
                    data-box={n}
                    className={`mini${n === box ? " is-here" : ""}${done ? " is-done" : ""}`}
                    onClick={(e) => pick(n, e.target)}
                    aria-label={[`Box ${n}`, boxLabel(layout, n), done && "caught"]
                      .filter(Boolean)
                      .join(", ")}
                    aria-current={n === box ? "true" : undefined}
                  >
                    <span className="mini__head" aria-hidden="true">
                      <span className="mini__number">{n}</span>
                      <span>{dexRange(layout, n)}</span>
                    </span>
                    <span className="mini__grid">
                      {SLOTS.map((slot) => {
                        const entry = contents?.get(slot);
                        if (!entry) return <span key={slot} className="mini__slot is-void" />;
                        const lit = hit?.has(entry.position);
                        return (
                          <span
                            key={slot}
                            data-slot={slot}
                            className={
                              "mini__slot" +
                              (hit ? (lit ? " is-lit" : " is-dim") : "") +
                              (caught?.has(entry.id) ? " is-got" : "")
                            }
                            title={`Box ${n}, slot ${slot} — ${entry.display_name}`}
                          >
                            <Sprite entry={entry} className="mini__sprite" alt="" lazy />
                          </span>
                        );
                      })}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
    </div>
  );
});
