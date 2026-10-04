import type { Entry } from "../catalog";
import { GENDER_SYMBOL, spokenName } from "../format";
import type { Layout, PlacedEntry } from "../layout";
import { Sprite } from "./Sprite";

interface Props {
  layout: Layout;
  current: PlacedEntry;
  onSelect: (entry: PlacedEntry) => void;
}

/** What tells the sexes apart, for a species with a slot for each. */
export function SexLooks({ layout, current, onSelect }: Props) {
  const sexes = sexesOf(layout, current);
  if (!sexes) return null;

  return (
    <div className="evo">
      <div className="eyebrow">Gender</div>
      <ol className="evo__stages">
        {sexes.map(({ entry, note }, i) => {
          const gender = i === 0 ? "M" : "F";
          const here = entry.position === current.position;
          return (
            <li className="evo__stage" key={entry.id}>
              <button
                type="button"
                className={`evo__face${here ? " is-here" : ""}`}
                onClick={() => onSelect(entry)}
                title={`Box ${entry.box} · slot ${entry.slot}`}
                aria-label={`${spokenName(GENDER_SYMBOL[gender])}: ${note}`}
              >
                <Sprite entry={entry} className="evo__sprite" alt="" />
                <span className={`sex__mark gender gender--${gender.toLowerCase()}`}>
                  {GENDER_SYMBOL[gender]}
                </span>
                <span className="evo__name">{note}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Both of the entry's looks by sex, male first, or null unless both have a slot
 * (the gender setting can leave the female out). */
export function sexesOf(
  layout: Layout,
  entry: Entry,
): { entry: PlacedEntry; note: string }[] | null {
  if (!entry.sexes) return null;
  const placed = entry.sexes.map(({ id, note }) => ({
    entry: layout.entries.find((e) => e.id === id),
    note,
  }));
  return placed.every((p) => p.entry) ? (placed as { entry: PlacedEntry; note: string }[]) : null;
}
