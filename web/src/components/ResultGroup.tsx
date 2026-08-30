import { useState } from "react";
import { Sprite } from "./Sprite";
import type { Group } from "../search";
import { DEX_LABELS } from "../types";

interface Props {
  group: Group;
  selected: boolean;
  onSelect: (box: number, positions: number[]) => void;
}

/**
 * A dex number can expand to anything from one entry to 63 (Alcremie in Galar).
 * Groups collapse by default and summarise their span, so a 63-form result is
 * as readable as a 1-form one - and the sprites inside stay unfetched until
 * the group is opened.
 */
export function ResultGroup({ group, selected, onSelect }: Props) {
  const entries = group.entries;
  const first = entries[0];
  const last = entries[entries.length - 1];
  const many = entries.length > 1;

  // Single-form results carry no detail worth hiding, so they start open.
  const [open, setOpen] = useState(!many);

  const span = many
    ? `Box ${first.box} slot ${first.slot} → Box ${last.box} slot ${last.slot}`
    : `Box ${first.box} slot ${first.slot}`;

  return (
    <section className={"group" + (selected ? " group--selected" : "")}>
      <header
        className="group__head"
        onClick={() => onSelect(first.box, entries.map((e) => e.position))}
      >
        <Sprite entry={first} className="group__icon" alt="" />
        <div className="group__ident">
          <h3 className="group__name">{group.displaySpecies}</h3>
          <p className="group__meta">
            <span className="tag">{DEX_LABELS[group.dex] ?? group.dex}</span>
            <span className="group__dexno">#{group.dexNo}</span>
            {many && <span className="group__forms">{entries.length} forms</span>}
          </p>
        </div>
        <div className="group__span">
          <span className="group__spantext">{span}</span>
          {many && (
            <button
              className="group__toggle"
              onClick={(e) => {
                e.stopPropagation();
                setOpen((v) => !v);
              }}
              aria-expanded={open}
            >
              {open ? "Hide forms" : "Show forms"}
            </button>
          )}
        </div>
      </header>

      {open && many && (
        <ol className="forms">
          {entries.map((entry) => (
            <li
              key={entry.position}
              className="forms__row"
              onClick={() => onSelect(entry.box, [entry.position])}
            >
              <Sprite entry={entry} className="forms__sprite" alt="" />
              <span className="forms__name">{entry.display_name}</span>
              <span className="forms__pos">
                Box {entry.box} · slot {entry.slot}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
