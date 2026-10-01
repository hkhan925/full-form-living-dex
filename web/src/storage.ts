import { useEffect, useMemo, useState } from "react";
import type { GameId } from "./catalog";
import { defaultSettings, type Settings } from "./layout";

// localStorage can throw (private browsing, blocked site data); everything
// here then falls back to defaults for the session.
function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Not persisted; fine.
  }
}

export type Theme = "dark" | "light";

// index.html reads this key before first paint to avoid a flash; keep in step.
const THEME_KEY = "livingdex.theme.v1";

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(() => {
    const set = document.documentElement.dataset.theme;
    return set === "light" || set === "dark" ? set : "dark";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // Not persisted; fine.
    }
  }, [theme]);
  return [theme, setTheme] as const;
}

const SETTINGS_KEY = "livingdex.settings.v1";

type AllSettings = Partial<Record<GameId, Settings>>;

/** A game's stored settings, merged over the defaults so a setting added later
 * has a value for someone who saved before it existed. */
export const storedSettings = (game: GameId): Settings => ({
  ...defaultSettings(),
  ...read<AllSettings>(SETTINGS_KEY)?.[game],
});

/** Settings are per game, stored as one map keyed by game. */
export function useSettings(game: GameId) {
  const [all, setAll] = useState<AllSettings>(() => read<AllSettings>(SETTINGS_KEY) ?? {});
  const stored = all[game];
  // Merged over the defaults, as storedSettings. Memoised: a new object every
  // render would recompute the layout and re-fire the jump to a search's first hit.
  const settings = useMemo(() => ({ ...defaultSettings(), ...stored }), [stored]);

  const update = (next: Settings) => {
    const nextAll = { ...all, [game]: next };
    setAll(nextAll);
    write(SETTINGS_KEY, nextAll);
  };
  return [settings, update] as const;
}

const TRACKING_KEY = "livingdex.tracking.v1";

/** Caught tracking, for every game. Off by default, so the app stays a lookup. */
export interface Tracking {
  on: boolean;
  /** Plays down the slots already caught. */
  missing: boolean;
}

export function useTracking() {
  const [tracking, setTracking] = useState<Tracking>(() => ({
    on: false,
    missing: false,
    ...read<Partial<Tracking>>(TRACKING_KEY),
  }));
  const update = (next: Tracking) => {
    setTracking(next);
    write(TRACKING_KEY, next);
  };
  return [tracking, update] as const;
}

const SHINY_KEY = "livingdex.shiny.v1";

/** Shiny artwork, for every game. Off by default. */
export function useShiny() {
  const [shiny, setShiny] = useState(() => read<boolean>(SHINY_KEY) === true);
  const update = (next: boolean) => {
    setShiny(next);
    write(SHINY_KEY, next);
  };
  return [shiny, update] as const;
}

const CAUGHT_KEY = "livingdex.caught.v1";
const SHINY_CAUGHT_KEY = "livingdex.caught-shiny.v1";

type AllCaught = Partial<Record<GameId, string[]>>;

/** Entry ids marked caught, per game, with shiny progress kept apart. Ids
 * outlive settings, so a form a setting hides keeps its mark. */
export function useCaught(game: GameId, shiny: boolean) {
  const normal = useCaughtIn(CAUGHT_KEY, game);
  const shinies = useCaughtIn(SHINY_CAUGHT_KEY, game);
  return shiny ? shinies : normal;
}

function useCaughtIn(key: string, game: GameId) {
  const [all, setAll] = useState<AllCaught>(() => read<AllCaught>(key) ?? {});
  const stored = all[game];
  const caught = useMemo(() => new Set(stored ?? []), [stored]);

  const toggle = (id: string) =>
    setAll((prev) => {
      const ids = new Set(prev[game] ?? []);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      const next = { ...prev, [game]: [...ids] };
      write(key, next);
      return next;
    });
  return [caught, toggle] as const;
}
