import { checklist, downloadCsv, printChecklist } from "../export";
import { listNames } from "../format";
import type { Layout, Settings } from "../layout";
import type { Options } from "../options";
import type { Theme, Tracking } from "../storage";
import { useModal } from "../useModal";

interface Props {
  settings: Settings;
  onChange: (next: Settings) => void;
  options: Options;
  gameName: string;
  dirty: boolean;
  onReset: () => void;
  onClose: () => void;
  theme: Theme;
  onTheme: (theme: Theme) => void;
  tracking: Tracking;
  onTracking: (next: Tracking) => void;
  shiny: boolean;
  onShiny: (on: boolean) => void;
  layout: Layout;
  /** Null unless caught tracking is on. */
  caught: ReadonlySet<string> | null;
}

/** Per game, offering only the settings that change something in it. */
export function SettingsPanel({
  settings,
  onChange,
  options,
  gameName,
  dirty,
  onReset,
  onClose,
  theme,
  onTheme,
  tracking,
  onTracking,
  shiny,
  onShiny,
  layout,
  caught,
}: Props) {
  const dialog = useModal(onClose);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) =>
    onChange({ ...settings, [key]: value });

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
        {sub && <span className="opt__sub">{sub}</span>}
      </span>
      {value && <span className="opt__value">{value}</span>}
    </label>
  );

  const choice = <T extends string | number>(
    label: string,
    sub: string,
    values: { value: T; text: string }[],
    current: T,
    onPick: (value: T) => void,
  ) => (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would bring its own border and legend layout
    <div className="opt opt--levels" role="group" aria-label={label}>
      <span className="opt__text">
        <span className="opt__label">{label}</span>
        {sub && <span className="opt__sub">{sub}</span>}
      </span>
      <div className="levels">
        {values.map(({ value, text }) => (
          <button
            type="button"
            key={value}
            className={`levels__btn${current === value ? " is-active" : ""}`}
            onClick={() => onPick(value)}
            aria-pressed={current === value}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );

  const {
    legendary,
    gender,
    repeats,
    national,
    appendix,
    outside,
    gifts,
    undexed,
    undexedLegendaries,
    reducible,
  } = options;
  const firstThree = (names: string[]) =>
    listNames(names.slice(0, 3), Math.max(0, names.length - 3));

  return (
    <div className="modal">
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Escape closes it through useModal */}
      <div className="scrim" onClick={onClose} />
      <div
        className="settings"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        tabIndex={-1}
        ref={dialog}
      >
        <header className="settings__head">
          <h2 className="settings__title">What counts as a slot</h2>
          <span className="settings__game">{gameName}</span>
          <div className="settings__actions">
            {dirty && (
              <button type="button" className="settings__reset" onClick={onReset}>
                Reset
              </button>
            )}
            <button
              type="button"
              className="settings__close"
              onClick={onClose}
              aria-label="Close settings"
            >
              &times;
            </button>
          </div>
        </header>

        <div className="settings__list">
          {national.species > 0 &&
            toggle(
              settings.national_dex,
              (on) => set("national_dex", on),
              "National dex",
              `instead of ${listNames(national.replaces)}`,
              String(national.species),
            )}

          {legendary.extra > 0 &&
            toggle(
              settings.legendary_forms === "all",
              (on) => set("legendary_forms", on ? "all" : "one"),
              "Every legendary form",
              firstThree(legendary.species),
              `+${legendary.extra}`,
            )}

          {gender.species > 0 &&
            toggle(
              settings.gender_differences,
              (on) => set("gender_differences", on),
              "Gender differences",
              "species",
              String(gender.species),
            )}

          {repeats.slots > 0 &&
            toggle(
              settings.dlc_repeats,
              (on) => set("dlc_repeats", on),
              "Repeat across dexes",
              "slots",
              String(repeats.slots),
            )}

          {appendix.names.length > 0 &&
            toggle(
              settings.appendix,
              (on) => set("appendix", on),
              listNames(appendix.names),
              "after the last numbered slot",
              `+${appendix.names.length}`,
            )}

          {outside.slots > 0 &&
            toggle(
              settings.outside_help,
              (on) => set("outside_help", on),
              "Requires another game",
              firstThree(outside.species),
              `+${outside.slots}`,
            )}

          {gifts.slots > 0 &&
            toggle(
              settings.gifts,
              (on) => set("gifts", on),
              "Event gifts",
              listNames(gifts.species),
              `+${gifts.slots}`,
            )}

          {undexed.slots > 0 &&
            toggle(
              settings.undexed,
              (on) => set("undexed", on),
              "Unnumbered evolutions",
              listNames(undexed.species),
              `+${undexed.slots}`,
            )}

          {undexedLegendaries.slots > 0 &&
            toggle(
              settings.undexed_legendaries,
              (on) => set("undexed_legendaries", on),
              "Unnumbered legendaries",
              "after the last numbered slot",
              `+${undexedLegendaries.slots}`,
            )}

          {reducible.map(({ species, label, forms, levels }) => {
            const current = settings.reduce[species] ?? "all";
            return (
              <div className="opt opt--levels" key={species}>
                <span className="opt__text">
                  <span className="opt__label">{label}</span>
                  <span className="opt__sub">{forms} forms</span>
                </span>
                <div className="levels">
                  {levels.map(({ level, slots }) => (
                    <button
                      type="button"
                      key={level}
                      className={`levels__btn${current === level ? " is-active" : ""}`}
                      onClick={() => set("reduce", { ...settings.reduce, [species]: level })}
                      aria-pressed={current === level}
                    >
                      {slots}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <h3 className="eyebrow settings__group">Every game</h3>
          {choice(
            "Theme",
            "",
            [
              { value: "dark", text: "Dark" },
              { value: "light", text: "Light" },
            ],
            theme,
            onTheme,
          )}
          {toggle(shiny, onShiny, "Shiny", "", "")}
          {toggle(
            tracking.on,
            (on) => onTracking({ ...tracking, on }),
            "Track caught",
            "hold a slot",
            "",
          )}
          {tracking.on &&
            toggle(
              tracking.missing,
              (missing) => onTracking({ ...tracking, missing }),
              "Missing only",
              "",
              "",
            )}
          {/* biome-ignore lint/a11y/useSemanticElements: a fieldset would bring its own border and legend layout */}
          <div className="opt opt--levels" role="group" aria-label="Checklist">
            <span className="opt__text">
              <span className="opt__label">Checklist</span>
            </span>
            <div className="levels">
              <button
                type="button"
                className="levels__btn"
                onClick={() => downloadCsv(`${layout.game}.csv`, checklist(layout, caught))}
              >
                CSV
              </button>
              <button
                type="button"
                className="levels__btn"
                onClick={() => printChecklist(gameName, checklist(layout, caught))}
              >
                Print
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
