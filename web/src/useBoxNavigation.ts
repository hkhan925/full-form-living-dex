import { useEffect, useRef } from "react";
import { STACKED } from "./reveal";

/** About one mouse-wheel notch. Trackpads emit many smaller deltas. */
const WHEEL_STEP = 60;

/** A swipe must travel this far sideways, and twice as far as it drifts
 * vertically, so a page scroll that wanders never pages. */
const SWIPE_DISTANCE = 50;

interface Options {
  /** The box and rail. Not the results panel, which scrolls on its own. */
  stage: HTMLElement | null;
  /** Suspends all three while a dialog is open, or before the layout exists. */
  paused: boolean;
  step: (delta: number) => void;
}

/** Paging boxes with the wheel or a swipe over the stage, and the arrow keys
 * anywhere. */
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
    if (!stage || paused) return;

    // Passive and judged on release, so the browser keeps scrolling, zooming
    // and tapping exactly as it would without this.
    let start: { x: number; y: number } | null = null;

    const onStart = (event: TouchEvent) => {
      const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
      const onRail = event.target instanceof Element && event.target.closest(".rail");
      // Zoomed in, a sideways drag pans the page; the rail's ticks are its own.
      start =
        event.touches.length === 1 && !zoomed && !onRail
          ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
          : null;
    };

    const onEnd = (event: TouchEvent) => {
      const touch = event.changedTouches[0];
      if (!start || !touch) return;
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      start = null;
      if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < 2 * Math.abs(dy)) return;
      latest.current(dx < 0 ? 1 : -1);
    };

    // A second finger makes it a pinch; the browser taking over cancels it.
    const onCancel = () => (start = null);
    const onMove = (event: TouchEvent) => {
      if (event.touches.length > 1) start = null;
    };

    stage.addEventListener("touchstart", onStart, { passive: true });
    stage.addEventListener("touchmove", onMove, { passive: true });
    stage.addEventListener("touchend", onEnd);
    stage.addEventListener("touchcancel", onCancel);
    return () => {
      stage.removeEventListener("touchstart", onStart);
      stage.removeEventListener("touchmove", onMove);
      stage.removeEventListener("touchend", onEnd);
      stage.removeEventListener("touchcancel", onCancel);
    };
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
 * (focused on load) does not, so the box gets them. The box's own slots move
 * between slots instead. */
function claimsArrowKeys(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el.closest(".box__grid")) return true;
  if (el instanceof HTMLInputElement) return el.value.length > 0;
  return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}
