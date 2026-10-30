import type { Entry, Look } from "../catalog";
import { formLabel, GENDER_SYMBOL, spokenName } from "../format";
import type { Layout, PlacedEntry } from "../layout";
import { Picture, Sprite } from "./Sprite";

interface Props {
  layout: Layout;
  current: PlacedEntry;
  onSelect: (entry: PlacedEntry) => void;
}

export interface PlacedLook extends Omit<Look, "id"> {
  entry: PlacedEntry;
}

/** What tells the sexes apart, for a species with a slot for each. */
export function SexLooks({ layout, current, onSelect }: Props) {
  const sexes = sexesOf(layout, current);
  if (!sexes) return null;
  return (
    <LookList
      title="Gender"
      looks={sexes}
      current={current}
      onSelect={onSelect}
      mark={(_, i) => {
        const gender = i === 0 ? "M" : "F";
        return {
          text: GENDER_SYMBOL[gender],
          spoken: spokenName(GENDER_SYMBOL[gender]),
          className: `gender gender--${gender.toLowerCase()}`,
        };
      }}
    />
  );
}

/** What tells apart forms that look alike from the front (Sinistea's stamp). */
export function FormLooks({ layout, current, onSelect }: Props) {
  const forms = formsOf(layout, current);
  if (!forms) return null;
  return (
    <LookList
      title="Forms"
      looks={forms}
      current={current}
      onSelect={onSelect}
      mark={({ entry }) => {
        const label = formLabel(entry.display_name) ?? entry.display_name;
        return { text: label, spoken: label, className: "" };
      }}
    />
  );
}

function LookList({
  title,
  looks,
  current,
  onSelect,
  mark,
}: {
  title: string;
  looks: PlacedLook[];
  current: PlacedEntry;
  onSelect: (entry: PlacedEntry) => void;
  mark: (look: PlacedLook, i: number) => { text: string; spoken: string; className: string };
}) {
  return (
    <div className="evo">
      <div className="eyebrow">{title}</div>
      <ol className="evo__stages">
        {looks.map((look, i) => {
          const { entry, note, picture, scale } = look;
          const m = mark(look, i);
          const here = entry.position === current.position;
          return (
            <li className="evo__stage" key={entry.id}>
              <button
                type="button"
                className={`evo__face${here ? " is-here" : ""}`}
                onClick={() => onSelect(entry)}
                title={`Box ${entry.box} · slot ${entry.slot}`}
                aria-label={`${m.spoken}: ${note}`}
              >
                {picture ? (
                  <Picture path={picture} className="look__picture" alt="" />
                ) : (
                  <Sprite
                    entry={entry}
                    className="evo__sprite"
                    alt=""
                    style={scale ? { transform: `scale(${scale})` } : undefined}
                  />
                )}
                <span className={`sex__mark ${m.className}`}>{m.text}</span>
                <span className="evo__name">{note}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The looks whose entry has a slot. */
function place(layout: Layout, looks: Look[]): PlacedLook[] {
  return looks.flatMap(({ id, ...rest }) => {
    const entry = layout.entries.find((e) => e.id === id);
    return entry ? [{ ...rest, entry }] : [];
  });
}

/** Both of the entry's looks by sex, male first, or null unless both have a slot
 * (the gender setting can leave the female out). */
export function sexesOf(layout: Layout, entry: Entry): PlacedLook[] | null {
  const placed = entry.sexes ? place(layout, entry.sexes) : [];
  return placed.length === 2 ? placed : null;
}

/** The lookalike forms that have a slot, or null unless at least two do. */
export function formsOf(layout: Layout, entry: Entry): PlacedLook[] | null {
  const placed = entry.forms ? place(layout, entry.forms) : [];
  return placed.length > 1 ? placed : null;
}
