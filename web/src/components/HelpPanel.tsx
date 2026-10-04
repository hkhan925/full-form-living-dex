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
      [["G"], "Choose a Game"],
      [["S"], "Settings"],
      [["Z"], "Whole Pokédex View"],
      [["?"], "Help"],
      [["←", "→"], "Previous or next Box"],
      [["↑", "↓", "←", "→"], "Move between Slots in a Box"],
      [["↑", "↓"], "Step through Search Results"],
      [["Enter"], "Open"],
      [["Esc"], "Close"],
    ],
  ],
  [
    "Touch and Mouse",
    [
      ["Swipe or scroll over a Box", "Previous or next Box"],
      ["Tap a Box marker", "Jump to that Box"],
      ["Tap a Slot", "See its Details"],
      ["Tap an Evolution", "Jump to its Slot"],
      ["Press and hold a Slot", "Mark it Caught, if Track Caught is on"],
    ],
  ],
  [
    "Search",
    [
      ["Type a name", "Finds it in every Pokédex"],
      ["Type a Pokédex number", "Finds every Pokémon with that number"],
      ["Misspell a name", "Small typos still find it"],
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
