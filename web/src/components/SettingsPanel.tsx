import { useEffect, useRef } from "react";
import { listNames } from "../format";
import type { Settings } from "../layout";
import type { Options } from "../options";

interface Props {
  settings: Settings;
  onChange: (next: Settings) => void;
  options: Options;
  gameName: string;
  dirty: boolean;
  onReset: () => void;
  onClose: () => void;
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
}: Props) {
  const dialog = useRef<HTMLDivElement>(null);
  const latestClose = useRef(onClose);
  latestClose.current = onClose;

  // A modal: focus moves in, the page behind is inert, Escape closes it, and
  // focus goes back to whatever opened it.
  useEffect(() => {
    const el = dialog.current!;
    const opener = document.activeElement as HTMLElement | null;
    const outside = Array.from(el.parentElement!.parentElement!.children).filter(
      (node) => node !== el.parentElement && !node.hasAttribute("inert"),
    );
    outside.forEach((node) => node.setAttribute("inert", ""));
    el.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") latestClose.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      outside.forEach((node) => node.removeAttribute("inert"));
      opener?.focus();
    };
  }, []);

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
        <span className="opt__sub">{sub}</span>
      </span>
      <span className="opt__value">{value}</span>
    </label>
  );

  const { legendary, gender, repeats, national, appendix, reducible } = options;

  return (
    <div className="modal">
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
              <button className="settings__reset" onClick={onReset}>
                Reset
              </button>
            )}
            <button className="settings__close" onClick={onClose} aria-label="Close settings">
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
              listNames(legendary.species.slice(0, 3), Math.max(0, legendary.species.length - 3)),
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
                      key={level}
                      className={"levels__btn" + (current === level ? " is-active" : "")}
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
    </div>
  );
}
