import type { Layout, PlacedEntry } from "./types";

/** One end of an evolution: a species, and a form when the form is the point. */
export interface EvoNode {
  species: string;
  /** Null where any form of the species qualifies - most of them. */
  form: string | null;
  /** Spelled out at build time, because the target may be in no catalogue. */
  name: string;
}

export interface EvoEdge {
  from: EvoNode;
  to: EvoNode;
  /** Keyed by game: what that game asks for. Never empty. */
  conditions: Record<string, string[]>;
}

export interface Evolutions {
  games: string[];
  chains: { edges: EvoEdge[] }[];
  /** Form slug -> the chain it is in and the edges of its own line. */
  lines: Record<string, { chain: number; edges: number[] }>;
}

let pending: Promise<Evolutions | null> | null = null;

/**
 * Loaded on demand and once.
 *
 * Half a megabyte answering all four games, which is worth its own chunk: it is
 * only ever read when a slot is tapped, and the grid is what people come for.
 *
 * Resolves null rather than rejecting, and forgets a failure instead of keeping
 * it: a container built before this file existed serves `index.html` for it
 * with a 200, which arrives here as a parse error. Memoising that would turn
 * one bad fetch into a session with no evolution lines and nothing on screen to
 * say so, so the panel simply renders without the section and the next slot you
 * tap tries again.
 */
export function loadEvolutions(): Promise<Evolutions | null> {
  pending ??= import("../../data/evolutions.json")
    .then((m) => m.default as unknown as Evolutions)
    .catch(() => {
      pending = null;
      return null;
    });
  return pending;
}

/** A step of a line, with the game's own answer already picked out. */
export interface EvoStep {
  from: EvoNode;
  to: EvoNode;
  conditions: string[];
}

/**
 * The line a form belongs to, in the order the file lists its edges.
 *
 * Which edges those are was settled at build time, because it is a question
 * about forms rather than about what is on screen: a Paldean Wooper's line is
 * not a Johto one's, and neither is the chain they share.
 */
export function lineOf(
  data: Evolutions,
  form: string,
  game: string,
): EvoStep[] {
  const line = data.lines[form];
  if (!line) return [];
  const edges = data.chains[line.chain].edges;
  return line.edges.map((i) => ({
    from: edges[i].from,
    to: edges[i].to,
    conditions: edges[i].conditions[game] ?? [],
  }));
}

/**
 * The slot a node occupies in this game, if it occupies one.
 *
 * An evolution can point out of the dex you are looking at, so this is allowed
 * to find nothing - the name still shows, it just has nowhere to go. A node
 * with no form of its own matches on species, which is what "any form" means
 * once a catalogue is the thing being asked.
 */
export function entryFor(layout: Layout, node: EvoNode): PlacedEntry | null {
  return (
    layout.entries.find((e) =>
      node.form ? e.form === node.form : e.species === node.species,
    ) ?? null
  );
}
