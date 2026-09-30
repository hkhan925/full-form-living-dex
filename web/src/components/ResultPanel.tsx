import { formLabel, plural, spanParts } from "../format";
import type { PlacedEntry } from "../layout";
import type { Group, SearchResult } from "../search";
import { FormLabel } from "./FormLabel";
import { Sprite } from "./Sprite";

interface Props {
  result: SearchResult;
  gameName: string;
  onSelectBox: (box: number) => void;
  onSelectEntry: (entry: PlacedEntry) => void;
}

/**
 * One species in one dex: the span first, then every form, with a rule where
 * the run crosses into a new box.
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

  return (
    <article className="answer">
      <button type="button" className="answer__head" onClick={() => onSelectBox(first.box)}>
        <span className="eyebrow">
          {group.displaySpecies} · {group.dexLabel}
          {group.dexNo !== null && ` #${group.dexNo}`}
        </span>
        <span className="answer__lead">{lead}</span>
        <span className="answer__detail">{detail}</span>
      </button>

      {entries.length > 1 && (
        <>
          <div className="eyebrow answer__formcount">{plural(entries.length, "form")}</div>
          <ol className="forms">
            {entries.map((entry, i) => {
              const opensBox = i > 0 && entry.box !== entries[i - 1].box;
              return (
                <li key={entry.id}>
                  {opensBox && (
                    <div className="forms__rule">
                      <span>Box {entry.box}</span>
                    </div>
                  )}
                  <button type="button" className="forms__row" onClick={() => onSelectEntry(entry)}>
                    {/* Lazy: this list can run past the panel. */}
                    <Sprite entry={entry} className="forms__sprite" alt="" lazy />
                    <FormLabel
                      className="forms__name"
                      label={formLabel(entry.display_name) ?? entry.display_name}
                    />
                    <span className="forms__slot">
                      <span className="sr-only">Slot </span>
                      {entry.slot}
                    </span>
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

/** The answer as one line, for the screen reader's live region. */
export function spokenResult(result: SearchResult, gameName: string): string {
  const group = result.groups[0];
  if (!group) return noMatch(result, gameName);
  const { lead, detail } = spanParts(group.entries[0], group.entries[group.entries.length - 1]);
  return `${group.displaySpecies}, ${lead}, ${detail.replace("→", "to")}`;
}

const noMatch = (result: SearchResult, gameName: string) =>
  `No match for “${result.query}” in ${gameName}.`;

export function ResultPanel({ result, gameName, onSelectBox, onSelectEntry }: Props) {
  if (result.groups.length === 0) {
    return <p className="panel__empty">{noMatch(result, gameName)}</p>;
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
