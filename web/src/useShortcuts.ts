import { type RefObject, useEffect, useRef } from "react";

interface Options {
  search: RefObject<HTMLInputElement | null>;
  /** Suspends them while a dialog is open. */
  paused: boolean;
  openGames: () => void;
  toggleSettings: () => void;
  toggleHelp: () => void;
  toggleDex: () => void;
}

/** `/` focuses the search, `G` opens the game sheet, `S` the settings, `Z`
 * the whole dex and `?` the help, from anywhere that isn't taking text. */
export function useShortcuts({
  search,
  paused,
  openGames,
  toggleSettings,
  toggleHelp,
  toggleDex,
}: Options) {
  const latest = useRef({ openGames, toggleSettings, toggleHelp, toggleDex });
  latest.current = { openGames, toggleSettings, toggleHelp, toggleDex };

  useEffect(() => {
    if (paused) return;

    const onKey = (event: KeyboardEvent) => {
      // Shift is allowed: some layouts need it for `/`.
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
      if (takesText(document.activeElement)) return;
      const key = event.key.toLowerCase();
      if (key === "/") {
        search.current?.focus();
        search.current?.select();
      } else if (key === "g") latest.current.openGames();
      else if (key === "s") latest.current.toggleSettings();
      else if (key === "z") latest.current.toggleDex();
      else if (key === "?") latest.current.toggleHelp();
      else return;
      event.preventDefault();
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused, search]);
}

function takesText(el: Element | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return (
    el.isContentEditable ||
    el instanceof HTMLInputElement ||
    el instanceof HTMLTextAreaElement ||
    el instanceof HTMLSelectElement
  );
}

/** Up and down through the buttons and links of a list, in document order. Up from the
 * first leaves for `above`, if given. Returns whether it moved. */
export function stepThrough(
  container: HTMLElement,
  from: Element | null,
  delta: number,
  above?: HTMLElement | null,
): boolean {
  const buttons = Array.from(
    container.querySelectorAll<HTMLElement>("button:not(:disabled), a[href]"),
  );
  if (!buttons.length) return false;
  const at = from ? buttons.indexOf(from as HTMLElement) : -1;
  if (at === 0 && delta < 0 && above) {
    above.focus();
    return true;
  }
  const next = buttons[Math.min(buttons.length - 1, Math.max(0, at + delta))];
  if (at === -1) buttons[0].focus();
  else next.focus();
  return true;
}
