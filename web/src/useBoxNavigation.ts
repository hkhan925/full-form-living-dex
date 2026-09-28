import { useEffect, useRef } from "react";
import { STACKED } from "./reveal";

/** About one mouse-wheel notch. Trackpads emit many smaller deltas. */
const WHEEL_STEP = 60;

interface Options {
  /** The box and rail. Not the results panel, which scrolls on its own. */
  stage: HTMLElement | null;
  /** Suspends both while a dialog is open, or before the layout exists. */
  paused: boolean;
  step: (delta: number) => void;
}

/** Paging boxes with the wheel over the stage and the arrow keys anywhere. */
export function useBoxNavigation({ stage, paused, step }: Options) {
  const carried = useRef(0);
  const latest = useRef(step);
  latest.current = step;

  useEffect(() => {
    if (!stage || paused) return;

    const onWheel = (event: WheelEvent) => {
      // Stacked on a narrow screen, the wheel scrolls the page as usual.
      if (window.matchMedia?.(STACKED).matches) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();

      // Accumulate deltas so a wheel notch or a trackpad swipe moves one box.
      if (carried.current !== 0 && carried.current > 0 !== event.deltaY > 0) {
        carried.current = 0;
      }
      carried.current += event.deltaY;
      if (Math.abs(carried.current) >= WHEEL_STEP) {
        latest.current(carried.current > 0 ? 1 : -1);
        carried.current = 0;
      }
    };

    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => stage.removeEventListener("wheel", onWheel);
  }, [stage, paused]);

  useEffect(() => {
    if (paused) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (claimsArrowKeys(document.activeElement)) return;
      event.preventDefault();
      latest.current(event.key === "ArrowRight" ? 1 : -1);
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused]);
}

/** Whether the focused element needs the arrow keys. An empty search field
 * (focused on load) does not, so the box gets them. */
function claimsArrowKeys(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLInputElement) return el.value.length > 0;
  return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}
