import { FormLabel } from "./FormLabel";
import { Sprite } from "./Sprite";
import { formLabel, plural, spanParts } from "../format";
import type { Group, SearchResult } from "../search";
import { DEX_LABELS, type PlacedEntry } from "../types";

interface Props {
  result: SearchResult;
  gameName: string;
  onSelectBox: (box: number) => void;
  onSelectEntry: (entry: PlacedEntry) => void;
}

/**
 * The answer to a search, stated before the detail.
 *
 * A dex number expands to anything from one slot to sixty-three, so the span
 * comes first at full size and the forms follow. Long runs get a rule wherever
 * they cross into a new box - which is the thing you actually act on, since you
 * fill one box at a time.
 */
function Answer({
  group,
  onSelectBox,
  onSelectEntry,
}: {
  group: Group;
  onSelectBox: (box: number) => void;
  onSelectEntry: (entry: PlacedEntry) => void;
}) {
  const entries = group.entries;
  const first = entries[0];
  const last = entries[entries.length - 1];
  const { lead, detail } = spanParts(first, last);
  const dex = DEX_LABELS[group.dex] ?? group.dex;

  return (
    <article className="answer">
      <button className="answer__head" onClick={() => onSelectBox(first.box)}>
        <span className="eyebrow">
          {group.displaySpecies} · {dex} #{group.dexNo}
        </span>
        <span className="answer__lead">{lead}</span>
        <span className="answer__detail">{detail}</span>
      </button>

      {entries.length > 1 && (
        <>
          <div className="eyebrow answer__formcount">
            {plural(entries.length, "form")}
          </div>
          <ol className="forms">
            {entries.map((entry, i) => {
              const opensBox = i > 0 && entry.box !== entries[i - 1].box;
              return (
                <li key={entry.position}>
                  {opensBox && (
                    <div className="forms__rule">
                      <span>Box {entry.box}</span>
                    </div>
                  )}
                  <button
                    className="forms__row"
                    onClick={() => onSelectEntry(entry)}
                  >
                    {/* A form list can be twenty Vivillon long and scrolls
                        inside the panel, so this is the one place where a
                        sprite is worth waiting until it is looked at. */}
                    <Sprite entry={entry} className="forms__sprite" alt="" lazy />
                    <FormLabel
                      className="forms__name"
                      label={formLabel(entry.display_name) ?? entry.display_name}
                    />
                    <span className="forms__slot">slot {entry.slot}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </article>
  );
}

export function ResultPanel({
  result,
  gameName,
  onSelectBox,
  onSelectEntry,
}: Props) {
  if (result.groups.length === 0) {
    return (
      <p className="panel__empty">
        No match for “{result.query}” in {gameName}.
      </p>
    );
  }

  return (
    <div className="panel__body">
      {result.kind === "number" && result.speciesCount > 1 && (
        <p className="eyebrow panel__note">
          {plural(result.speciesCount, "species")} share #{result.query}
        </p>
      )}
      {result.groups.map((group) => (
        <Answer
          key={group.key}
          group={group}
          onSelectBox={onSelectBox}
          onSelectEntry={onSelectEntry}
        />
      ))}
    </div>
  );
}
