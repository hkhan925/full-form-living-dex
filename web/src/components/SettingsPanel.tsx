import { REDUCIBLE, type ReduceLevel, type Settings } from "../types";

interface Props {
  settings: Settings;
  onChange: (next: Settings) => void;
  /** Which reducible sets actually occur in this game - the rest are hidden. */
  presentSpecies: Set<string>;
  hasRepeats: boolean;
  gameName: string;
  onReset: () => void;
  dirty: boolean;
}

const LEVEL_LABEL: Record<ReduceLevel, string> = {
  all: "Every form",
  reduced: "9 creams",
  one: "Just one",
};

/**
 * Settings are per game on purpose: DLC repeats only exist for Sword/Shield and
 * Scarlet/Violet, Unown only matters in Legends Arceus. Toggles that cannot
 * affect the game on screen are hidden rather than shown greyed out, so the
 * panel only ever offers decisions that mean something here.
 */
export function SettingsPanel({
  settings, onChange, presentSpecies, hasRepeats, gameName, onReset, dirty,
}: Props) {
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    onChange({ ...settings, [key]: value });

  const setReduce = (species: string, level: ReduceLevel) =>
    onChange({ ...settings, reduce: { ...settings.reduce, [species]: level } });

  const reducible = REDUCIBLE.filter((r) => presentSpecies.has(r.species));

  return (
    <div className="settings">
      <div className="settings__head">
        <h2 className="settings__title">What counts as a slot</h2>
        <p className="settings__sub">Applies to {gameName} only.</p>
        {dirty && (
          <button className="settings__reset" onClick={onReset}>
            Reset to defaults
          </button>
        )}
      </div>

      <label className="opt">
        <input
          type="checkbox"
          checked={settings.legendary_forms === "all"}
          onChange={(e) => set("legendary_forms", e.target.checked ? "all" : "one")}
        />
        <span>
          <strong>A slot for every legendary form</strong>
          <em>
            Off by default: a legendary gets as many slots as it can be caught
            times per save, which is one. On, Ogerpon's four masks and Urshifu's
            two styles each take their own.
          </em>
        </span>
      </label>

      <label className="opt">
        <input
          type="checkbox"
          checked={settings.gender_differences}
          onChange={(e) => set("gender_differences", e.target.checked)}
        />
        <span>
          <strong>Gender differences</strong>
          <em>Every documented difference gets its own slot, however subtle.</em>
        </span>
      </label>

      {hasRepeats && (
        <label className="opt">
          <input
            type="checkbox"
            checked={settings.dlc_repeats}
            onChange={(e) => set("dlc_repeats", e.target.checked)}
          />
          <span>
            <strong>A slot in every dex it appears in</strong>
            <em>
              Off, a species gets one slot per game rather than one per dex.
              The largest single change available here.
            </em>
          </span>
        </label>
      )}

      <label className="opt">
        <input
          type="checkbox"
          checked={settings.appendix}
          onChange={(e) => set("appendix", e.target.checked)}
        />
        <span>
          <strong>Storable extras</strong>
          <em>
            Eternal Flower Floette — unique, cannot evolve, and sits after the
            last numbered slot rather than beside the other Floette.
          </em>
        </span>
      </label>

      {reducible.length > 0 && (
        <div className="settings__group">
          <h3 className="settings__grouptitle">Large form sets</h3>
          {reducible.map(({ species, label, levels }) => (
            <div key={species} className="levels">
              <span className="levels__name">{label}</span>
              <div className="levels__choices">
                {levels.map((level) => (
                  <button
                    key={level}
                    className={
                      "levels__btn" +
                      ((settings.reduce[species] ?? "all") === level
                        ? " is-active"
                        : "")
                    }
                    onClick={() => setReduce(species, level)}
                  >
                    {LEVEL_LABEL[level]}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="settings__note">
            Only these are adjustable. Furfrou's 10 trims and Minior's 7 colours
            are small enough to just collect.
          </p>
        </div>
      )}

      <label className="opt opt--inline">
        <span>
          <strong>Inbox offset</strong>
          <em>Blank boxes left in front while you sort.</em>
        </span>
        <select
          value={settings.offset_boxes}
          onChange={(e) => set("offset_boxes", Number(e.target.value))}
        >
          {[0, 1, 2, 3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {n} {n === 1 ? "box" : "boxes"}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
