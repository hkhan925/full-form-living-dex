import { maypop } from "@basilica-digital/maypop-sdk";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GameId } from "./catalog";
import { defaultSettings, type Settings } from "./layout";

export type Theme = "dark" | "light";

// index.html reads this key before first paint to avoid a flash; keep in step.
const THEME_KEY = "livingdex.theme.v1";

/** The theme stays on the device, in localStorage, so the page can paint in it
 * before any script loads. */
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

/** Caught tracking, for every game. Off by default, so the app stays a lookup. */
export interface Tracking {
  on: boolean;
  /** Plays down the slots already caught. */
  missing: boolean;
}

/** Choices that hold for every game: shiny artwork and caught tracking. */
interface Prefs {
  shiny: boolean;
  tracking: Tracking;
}

const defaultPrefs: Prefs = { shiny: false, tracking: { on: false, missing: false } };

/**
 * What is saved for the player, one KV value per name under their private
 * prefix: `settings/<game>`, `caught/<game>`, `caught-shiny/<game>` and `prefs`.
 * One value per game list, not per entry, as a device syncs at most 5,000 keys.
 */
interface Saves {
  settings: Partial<Record<GameId, Partial<Settings>>>;
  caught: Partial<Record<GameId, string[]>>;
  "caught-shiny": Partial<Record<GameId, string[]>>;
  prefs: Prefs;
}

type Known = Map<string, { json: string; value: unknown }>;

// Keys sorted, as the server may hand back an object's keys in another order.
const jsonOf = (value: unknown) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );

/** Merged over the defaults, so a field added later has a value for an older save. */
const readPrefs = (stored: unknown): Prefs => {
  const p = stored as Partial<Prefs> | null;
  return {
    shiny: p?.shiny === true,
    tracking: { ...defaultPrefs.tracking, ...p?.tracking },
  };
};

/** Every change arrives as the whole prefix, so a value whose JSON is unchanged
 * keeps its identity; otherwise the layout and the jump to a search's first hit
 * would rerun on every mark. */
function readSaves(prefix: string, entries: { key: string; value: unknown }[], known: Known) {
  const saves: Saves = { settings: {}, caught: {}, "caught-shiny": {}, prefs: defaultPrefs };
  for (const { key, value } of entries) {
    const name = key.slice(prefix.length);
    const json = jsonOf(value);
    let kept = known.get(name);
    if (kept?.json !== json) {
      kept = { json, value: name === "prefs" ? readPrefs(value) : value };
      known.set(name, kept);
    }
    const [kind, game] = name.split("/") as [string, GameId | undefined];
    if (kind === "prefs") saves.prefs = kept.value as Prefs;
    else if (game && (kind === "settings" || kind === "caught" || kind === "caught-shiny")) {
      saves[kind][game] = kept.value as never;
    }
  }
  return saves;
}

/**
 * The player's settings, shiny and tracking choices and caught marks, synced
 * across their devices through Maypop. `loaded` is false, and the values the
 * defaults, until this device's copy of the store first answers. A change shows at once and is
 * saved in the background, unless this viewer can't write.
 */
export function useSaves(game: GameId) {
  const [saves, setSaves] = useState<Saves | null>(null);
  const latest = useRef<Saves | null>(null);
  const known = useRef<Known>(new Map());

  useEffect(() => {
    let live = true;
    let stop: (() => void) | undefined;
    const show = (next: Saves) => {
      latest.current = next;
      setSaves(next);
    };
    maypop
      .ready()
      .then(() => {
        if (!live) return;
        const id = maypop.user?.id;
        if (!id) return show(readSaves("", [], known.current));
        const prefix = `private/${id}/`;
        stop = maypop.kv.subscribe(prefix, (entries) =>
          show(readSaves(prefix, entries, known.current)),
        );
      })
      .catch(() => live && show(readSaves("", [], known.current)));
    return () => {
      live = false;
      stop?.();
    };
  }, []);

  const save = (name: string, value: unknown, next: Saves) => {
    known.current.set(name, { json: jsonOf(value), value });
    latest.current = next;
    setSaves(next);
    const id = maypop.user?.id;
    if (maypop.mode !== "read-write" || !id) return;
    // A refused write rolls back in the replica, and the subscription follows.
    maypop.kv.set(`private/${id}/${name}`, value).catch(() => {});
  };

  const prefs = saves?.prefs ?? defaultPrefs;
  const stored = saves?.settings[game];
  // Memoised: a new object every render would recompute the layout and re-fire
  // the jump to a search's first hit.
  const settings = useMemo(() => ({ ...defaultSettings(), ...stored }), [stored]);
  const list = saves?.[prefs.shiny ? "caught-shiny" : "caught"][game];
  const caught = useMemo(() => new Set(list ?? []), [list]);

  const setSettings = (next: Settings) => {
    const now = latest.current;
    if (now)
      save(`settings/${game}`, next, { ...now, settings: { ...now.settings, [game]: next } });
  };
  const setPrefs = (next: Prefs) => {
    const now = latest.current;
    if (now) save("prefs", next, { ...now, prefs: next });
  };
  const setTracking = (tracking: Tracking) =>
    setPrefs({ ...(latest.current?.prefs ?? defaultPrefs), tracking });
  const setShiny = (shiny: boolean) =>
    setPrefs({ ...(latest.current?.prefs ?? defaultPrefs), shiny });

  /** Ids outlive settings, so a form a setting hides keeps its mark. */
  const toggleCaught = (id: string) => {
    const now = latest.current;
    if (!now) return;
    const kind = now.prefs.shiny ? "caught-shiny" : "caught";
    const ids = new Set(now[kind][game]);
    if (ids.has(id)) ids.delete(id);
    else ids.add(id);
    const next = [...ids];
    save(`${kind}/${game}`, next, { ...now, [kind]: { ...now[kind], [game]: next } });
  };

  /** Any game's settings, merged over the defaults, for searching the others. */
  const settingsIn = useCallback(
    (other: GameId): Settings => ({ ...defaultSettings(), ...latest.current?.settings[other] }),
    [],
  );

  return {
    loaded: saves !== null,
    settings,
    setSettings,
    tracking: prefs.tracking,
    setTracking,
    shiny: prefs.shiny,
    setShiny,
    caught,
    toggleCaught,
    settingsIn,
  };
}
