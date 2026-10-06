import { useContext, useEffect, useState } from "react";
import type { Catalog, GameId } from "../catalog";
import { type Evolutions, lineOf, loadEvolutions } from "../evolution";
import { bulbapediaUrl, formLabel, howLabels, plural } from "../format";
import { type Layout, type PlacedEntry, runOf } from "../layout";
import { EvolutionLine } from "./EvolutionLine";
import { FormLabel } from "./FormLabel";
import { CheckIcon } from "./icons";
import { FormLooks, SexLooks } from "./SexLooks";
import { Shiny, Sprite } from "./Sprite";

interface Props {
  layout: Layout;
  catalog: Catalog;
  entry: PlacedEntry;
  onSelectEntry: (entry: PlacedEntry) => void;
  /** Whether this slot is caught, or null while tracking is off. */
  got: boolean | null;
  onMark: (entry: PlacedEntry) => void;
}

/** What is in the tapped slot: who it is, how to get it, and its evolution line. */
export function Inspector({ layout, catalog, entry, onSelectEntry, got, onMark }: Props) {
  // Retried on each new selection until it loads; see loadEvolutions.
  const [loaded, setLoaded] = useState<{ game: GameId; data: Evolutions } | null>(null);
  const evolutions = loaded?.game === layout.game ? loaded.data : null;
  useEffect(() => {
    if (evolutions) return;
    let live = true;
    const game = layout.game;
    loadEvolutions(game).then((data) => {
      if (live && data) setLoaded({ game, data });
    });
    return () => {
      live = false;
    };
  }, [evolutions, layout.game, entry]);

  const form = formLabel(entry.display_name);
  const dex = layout.sections.find((s) => s.dex === entry.dex)?.label ?? entry.dex;
  const run = runOf(layout, entry);
  const steps = evolutions ? lineOf(evolutions, entry.form) : [];

  const how = howLabels(entry);
  const shiny = useContext(Shiny);
  const numbered = entry.dex_no !== null;
  const runs = run.length > 1;
  const neverShiny = shiny && entry.never_shiny;

  return (
    <div className="panel__body">
      <div className="portrait">
        {/* Mirrors the tapped cell's corner. */}
        <span className="portrait__slot">
          <span className="sr-only">Slot </span>
          {entry.slot}
        </span>
        <Sprite entry={entry} className="portrait__sprite" alt="" />
        <div className="portrait__ident">
          <h2 className="portrait__name">
            <a
              className="portrait__link"
              href={bulbapediaUrl(entry.species_name)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {entry.species_name}
            </a>
          </h2>
          {form && <FormLabel label={form} className="portrait__form" />}
          {/* An unnumbered entry only borrows the section's boxes; that dex doesn't list it. */}
          {(numbered || runs || neverShiny) && (
            <p className="portrait__dex">
              {numbered && `${dex} #${entry.dex_no}`}
              {runs && (
                <span className="run">
                  {numbered && " · "}
                  {plural(run.length, "form")}
                </span>
              )}
              {neverShiny && (
                <span className="run">
                  {(numbered || runs) && " · "}
                  Never shiny
                </span>
              )}
            </p>
          )}
          {how.length > 0 && (
            <ul className="how" aria-label="How to get">
              {how.map((label) => (
                <li className="how__tag" key={label}>
                  {label}
                </li>
              ))}
            </ul>
          )}
        </div>
        {got !== null && (
          <button
            type="button"
            className={`mark${got ? " is-on" : ""}`}
            onClick={() => onMark(entry)}
            aria-pressed={got}
            aria-label="Caught"
            title="Caught"
          >
            <CheckIcon />
          </button>
        )}
      </div>

      <EvolutionLine
        layout={layout}
        catalog={catalog}
        steps={steps}
        current={entry}
        onSelect={onSelectEntry}
      />
      <SexLooks layout={layout} current={entry} onSelect={onSelectEntry} />
      <FormLooks layout={layout} current={entry} onSelect={onSelectEntry} />
    </div>
  );
}
