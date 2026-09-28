/** Where the panel stacks below the box; keep in step with styles.css. */
export const STACKED = "(max-width: 900px)";

/** Scrolls an element on screen when the layout is stacked. Side by side, the
 * box and panel are both already there. */
export function reveal(el: Element | null) {
  if (!el || !window.matchMedia?.(STACKED).matches) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // jsdom has no scrollIntoView.
  el.scrollIntoView?.({ block: "nearest", behavior: still ? "auto" : "smooth" });
}
