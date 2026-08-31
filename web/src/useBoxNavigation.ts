import { useEffect, useRef } from "react";

/** About one mouse-wheel notch. Trackpads emit many smaller deltas. */
const WHEEL_STEP = 60;

interface Options {
  /**
   * The box and its rail - deliberately not the results panel, which scrolls.
   *
   * The element itself rather than a ref, so that binding follows it. Switching
   * games takes the box away and brings a new one back, and a ref would leave
   * the wheel listening to the element that went with it.
   */
  stage: HTMLElement | null;
  /** Suspends both while a dialog is open, or before the layout exists. */
  paused: boolean;
  step: (delta: number) => void;
}

/**
 * Paging boxes with the wheel and the arrow keys.
 *
 * The wheel is bound to the stage rather than the window so the results panel
 * keeps its own scrolling - searching Alcremie puts sixty-three rows in there,
 * and stealing the wheel from them would be worse than not having this at all.
 */
export function useBoxNavigation({ stage, paused, step }: Options) {
  const carried = useRef(0);
  const latest = useRef(step);
  latest.current = step;

  useEffect(() => {
    if (!stage || paused) return;

    const onWheel = (event: WheelEvent) => {
      // Stacked on a narrow screen the page itself scrolls and there is no
      // fixed box to page through, so the gesture keeps its usual meaning.
      if (window.matchMedia?.("(max-width: 900px)").matches) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();

      // A wheel sends one large delta per notch where a trackpad sends a
      // stream of small ones, so deltas accumulate until they are worth a box
      // and no single event is ever worth more than one. Otherwise a notch
      // jumps two boxes and a swipe tears through the whole game.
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

/**
 * Whether an arrow key belongs to whatever holds focus.
 *
 * The search field takes focus on load, so refusing outright would leave the
 * keys dead until you clicked elsewhere. An empty field has no caret to move,
 * so the box gets the key; the moment there is text to edit, the field keeps it.
 */
function claimsArrowKeys(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLInputElement) return el.value.length > 0;
  return el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}
