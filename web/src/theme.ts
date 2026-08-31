export type Theme = "dark" | "light";

export const THEME_KEY = "livingdex.theme.v1";

/**
 * The theme is written onto <html> rather than held only in React state.
 *
 * index.html applies the same rule inline before first paint, so the page never
 * flashes the wrong palette on load; this keeps the attribute and the stored
 * preference in step once React takes over.
 */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Private browsing and blocked site data are fine; the theme just resets.
  }
}

/** The stored choice, else whatever the device asks for. */
export function initialTheme(): Theme {
  const attr = document.documentElement.dataset.theme;
  if (attr === "light" || attr === "dark") return attr;
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Fall through to the device preference.
  }
  return window.matchMedia?.("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}
