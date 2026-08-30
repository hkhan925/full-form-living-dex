import { listNames, type Applicability } from "../applicability";
import type { ReduceLevel, Settings } from "../types";

interface Props {
  settings: Settings;
  onChange: (next: Settings) => void;
  /** What each setting would actually do to the game on screen. */
  info: Applicability;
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
 * Settings are per game, and so is this panel.
 *
 * A toggle is only shown when it can change something in the game on screen,
 * and every description is built from that game's catalogue. Legends Z-A has no
 * DLC repeats and no Alcremie; Scarlet/Violet has no storable extras. Offering
 * inert switches, or describing them with examples from another game, is worse
 * than not offering them.
 */
export function SettingsPanel({
  settings,
  onChange,
  info,
  gameName,
  onReset,
  dirty,
}: Props) {
  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    onChange({ ...settings, [key]: value });

  const setReduce = (species: string, level: ReduceLevel) =>
    onChange({ ...settings, reduce: { ...settings.reduce, [species]: level } });

  return (
    <div className="settings">
      <div className="settings__head">
        <h2 className="settings__title">What counts as a slot</h2>
        <p className="settings__sub">
          Applies to {gameName} only. Options that would change nothing here are
          not shown.
        </p>
        {dirty && (
          <button className="settings__reset" onClick={onReset}>
            Reset to defaults
          </button>
        )}
      </div>

      {info.legendary.applies && (
        <label className="opt">
          <input
            type="checkbox"
            checked={settings.legendary_forms === "all"}
            onChange={(e) =>
              set("legendary_forms", e.target.checked ? "all" : "one")
            }
          />
          <span>
            <strong>A slot for every legendary form</strong>
            <em>
              Off, a legendary gets as many slots as it can be caught times per
              save — one. On, {info.legendary.extra} more slot
              {info.legendary.extra === 1 ? "" : "s"} appear here, across{" "}
              {listNames(info.legendary.examples, info.legendary.more)}.
            </em>
          </span>
        </label>
      )}

      {info.gender.applies && (
        <label className="opt">
          <input
            type="checkbox"
            checked={settings.gender_differences}
            onChange={(e) => set("gender_differences", e.target.checked)}
          />
          <span>
            <strong>Gender differences</strong>
            <em>
              {info.gender.species} species here look different by gender, and
              each gets both — however subtle the difference.
            </em>
          </span>
        </label>
      )}

      {info.repeats.applies && (
        <label className="opt">
          <input
            type="checkbox"
            checked={settings.dlc_repeats}
            onChange={(e) => set("dlc_repeats", e.target.checked)}
          />
          <span>
            <strong>A slot in every dex it appears in</strong>
            <em>
              {info.repeats.slots} slots here are a species turning up in a
              second or third dex. Off, each gets one slot for the whole game.
            </em>
          </span>
        </label>
      )}

      {info.appendix.applies && (
        <label className="opt">
          <input
            type="checkbox"
            checked={settings.appendix}
            onChange={(e) => set("appendix", e.target.checked)}
          />
          <span>
            <strong>Storable extras</strong>
            <em>
              {listNames(info.appendix.names, 0)} — storable, but sits after the
              last numbered slot rather than beside its dex number.
            </em>
          </span>
        </label>
      )}

      {info.reducible.length > 0 && (
        <div className="settings__group">
          <h3 className="settings__grouptitle">Large form sets</h3>
          {info.reducible.map(({ species, label, levels, count }) => (
            <div key={species} className="levels">
              <span className="levels__name">
                {label}
                <em className="levels__count">{count} forms here</em>
              </span>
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
            Only these are adjustable. Smaller sets — Furfrou's trims, Minior's
            colours — are short enough to just collect.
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
