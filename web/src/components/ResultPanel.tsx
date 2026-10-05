import { GAMES, type GameId } from "../catalog";
import { formLabel, plural, spanParts } from "../format";
import type { PlacedEntry } from "../layout";
import type { Elsewhere, Group, SearchResult } from "../search";
import { FormLabel } from "./FormLabel";
import { GameTitle } from "./GameTitle";
import { Sprite } from "./Sprite";

interface Props {
  result: SearchResult;
  gameName: string;
  /** Where a search that found nothing here lands in the other games. */
  elsewhere: Elsewhere[] | null;
  onSelectBox: (box: number) => void;
  onSelectEntry: (entry: PlacedEntry) => void;
  onSearchIn: (game: GameId) => void;
}

const gameOf = (id: GameId) => GAMES.find((g) => g.id === id)!;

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
          {group.displaySpecies}
          {group.dexNo !== null && ` · ${group.dexLabel} #${group.dexNo}`}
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
export function spokenResult(
  result: SearchResult,
  gameName: string,
  elsewhere: Elsewhere[] | null,
): string {
  const group = result.groups[0];
  if (!group) {
    const found = elsewhere?.map((e) => `${gameOf(e.game).name}, box ${e.box}`) ?? [];
    return found.length
      ? `${noMatch(result, gameName)} ${found.join("; ")}.`
      : noMatch(result, gameName);
  }
  const { lead, detail } = spanParts(group.entries[0], group.entries[group.entries.length - 1]);
  return `${group.displaySpecies}, ${lead}, ${detail.replace("→", "to")}`;
}

const noMatch = (result: SearchResult, gameName: string) =>
  `No match for “${result.query}” in ${gameName}.`;

export function ResultPanel({
  result,
  gameName,
  elsewhere,
  onSelectBox,
  onSelectEntry,
  onSearchIn,
}: Props) {
  if (result.groups.length === 0 && !elsewhere?.length) {
    return <p className="panel__empty">{noMatch(result, gameName)}</p>;
  }
  if (result.groups.length === 0) {
    return (
      <div className="panel__body">
        <p className="panel__miss">{noMatch(result, gameName)}</p>
        <ol className="forms">
          {elsewhere?.map(({ game, box, entry }) => (
            <li key={game}>
              <button type="button" className="forms__row" onClick={() => onSearchIn(game)}>
                <Sprite entry={entry} className="forms__sprite" alt="" lazy />
                <span className="forms__name">
                  <GameTitle game={gameOf(game)} />
                </span>
                <span className="forms__slot">Box {box}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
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
