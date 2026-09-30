import { useEffect, useRef } from "react";

/**
 * A modal: focus moves into the returned element, the page behind is inert,
 * Escape closes it, and focus goes back to whatever opened it. The element sits
 * in a wrapper that is a direct child of the app.
 */
export function useModal(onClose: () => void) {
  const dialog = useRef<HTMLDivElement>(null);
  const latestClose = useRef(onClose);
  latestClose.current = onClose;

  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    const outside = Array.from(el.parentElement!.parentElement!.children).filter(
      (node) => node !== el.parentElement && !node.hasAttribute("inert"),
    );
    for (const node of outside) node.setAttribute("inert", "");
    el.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") latestClose.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      for (const node of outside) node.removeAttribute("inert");
      opener?.focus();
    };
  }, []);

  return dialog;
}
