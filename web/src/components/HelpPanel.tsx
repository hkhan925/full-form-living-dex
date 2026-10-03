import { useModal } from "../useModal";

interface Props {
  onClose: () => void;
}

/** Keys are drawn as keys; a string is a gesture or a thing to type. */
type Row = [what: string[] | string, does: string];

const GROUPS: [title: string, rows: Row[]][] = [
  [
    "Keys",
    [
      [["/"], "Search"],
      [["G"], "Game"],
      [["S"], "Settings"],
      [["Z"], "Whole dex"],
      [["?"], "Help"],
      [["←", "→"], "Page boxes"],
      [["↑", "↓", "←", "→"], "Slots, in the box"],
      [["↑", "↓"], "Results, from the search"],
      [["Enter"], "Open"],
      [["Esc"], "Close"],
    ],
  ],
  [
    "Touch and mouse",
    [
      ["Swipe or wheel over the box", "Page boxes"],
      ["Tap a tick", "Its box"],
      ["Tap a slot", "Details"],
      ["Tap an evolution", "Its slot"],
      ["Hold a slot", "Caught, with Track caught on"],
    ],
  ],
  [
    "Search",
    [
      ["Name", "Every dex it's in"],
      ["Dex number", "Every species with it"],
      ["Typo", "Forgiven from 4 letters"],
    ],
  ],
];

/** The shortcuts and gestures that nothing on screen shows. */
export function HelpPanel({ onClose }: Props) {
  const dialog = useModal(onClose);

  return (
    <div className="modal">
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Escape closes it through useModal */}
      <div className="scrim" onClick={onClose} />
      <div
        className="settings"
        role="dialog"
        aria-modal="true"
        aria-label="Help"
        tabIndex={-1}
        ref={dialog}
      >
        <header className="settings__head">
          <h2 className="settings__title">Help</h2>
          <div className="settings__actions">
            <button
              type="button"
              className="settings__close"
              onClick={onClose}
              aria-label="Close help"
            >
              &times;
            </button>
          </div>
        </header>

        <div className="settings__list">
          {GROUPS.map(([title, rows]) => (
            <section key={title}>
              <h3 className="eyebrow settings__group">{title}</h3>
              <dl className="help">
                {rows.map(([what, does]) => (
                  <div className="help__row" key={String(what) + does}>
                    <dt className="help__what">
                      {typeof what === "string"
                        ? what
                        : what.map((key) => <kbd key={key}>{key}</kbd>)}
                    </dt>
                    <dd className="help__does">{does}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
