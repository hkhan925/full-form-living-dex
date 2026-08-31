import { listNames, type Applicability } from "../applicability";
import type { ReduceLevel, Settings } from "../types";

interface Props {
  settings: Settings;
  onChange: (next: Settings) => void;
  /** What each setting would do to the game on screen. */
  info: Applicability;
  gameName: string;
  onReset: () => void;
  dirty: boolean;
  onClose: () => void;
}

/**
 * Per-game, and only what this game has.
 *
 * Every figure is read out of that game's catalogue, so a toggle that would
 * change nothing is absent and the numbers beside the ones that remain are the
 * slots they actually add or remove.
 */
export function SettingsPanel({
  settings,
  onChange,
  info,
  gameName,
  onReset,
  dirty,
  onClose,
}: Props) {
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    onChange({ ...settings, [key]: value });

  const setReduce = (species: string, level: ReduceLevel) =>
    onChange({ ...settings, reduce: { ...settings.reduce, [species]: level } });

  const toggle = (
    on: boolean,
    onToggle: (next: boolean) => void,
    label: string,
    sub: string,
    value: string,
  ) => (
    <label className="opt">
      <input
        type="checkbox"
        className="opt__switch"
        checked={on}
        onChange={(e) => onToggle(e.target.checked)}
      />
      <span className="opt__text">
        <span className="opt__label">{label}</span>
        <span className="opt__sub">{sub}</span>
      </span>
      <span className="opt__value">{value}</span>
    </label>
  );

  return (
    <div className="settings" role="dialog" aria-label="Settings">
      <header className="settings__head">
        <h2 className="settings__title">What counts as a slot</h2>
        <span className="settings__game">{gameName}</span>
        <div className="settings__actions">
          {dirty && (
            <button className="settings__reset" onClick={onReset}>
              Reset
            </button>
          )}
          <button
            className="settings__close"
            onClick={onClose}
            aria-label="Close settings"
          >
            &times;
          </button>
        </div>
      </header>

      <div className="settings__list">
        {info.legendary.applies &&
          toggle(
            settings.legendary_forms === "all",
            (on) => set("legendary_forms", on ? "all" : "one"),
            "Every legendary form",
            listNames(info.legendary.examples, info.legendary.more),
            `+${info.legendary.extra}`,
          )}

        {info.gender.applies &&
          toggle(
            settings.gender_differences,
            (on) => set("gender_differences", on),
            "Gender differences",
            "species",
            String(info.gender.species),
          )}

        {info.repeats.applies &&
          toggle(
            settings.dlc_repeats,
            (on) => set("dlc_repeats", on),
            "Repeat across dexes",
            "slots",
            String(info.repeats.slots),
          )}

        {info.appendix.applies &&
          toggle(
            settings.appendix,
            (on) => set("appendix", on),
            listNames(info.appendix.names, 0),
            "after the last numbered slot",
            `+${info.appendix.names.length}`,
          )}

        {info.reducible.map(({ species, label, levels, count, counts }) => (
          <div className="opt opt--levels" key={species}>
            <span className="opt__text">
              <span className="opt__label">{label}</span>
              <span className="opt__sub">{count} forms</span>
            </span>
            <div className="levels">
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
                  aria-pressed={(settings.reduce[species] ?? "all") === level}
                >
                  {counts[level]}
                </button>
              ))}
            </div>
          </div>
        ))}

        <label className="opt opt--levels">
          <span className="opt__text">
            <span className="opt__label">Offset</span>
            <span className="opt__sub">blank boxes in front</span>
          </span>
          <select
            className="opt__select"
            value={settings.offset_boxes}
            onChange={(e) => set("offset_boxes", Number(e.target.value))}
          >
            {[0, 1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
