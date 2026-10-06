import type { Catalog, Entry, GameId } from "./catalog";
import type { Layout, PlacedEntry } from "./layout";

/** data/evolutions/<game>.json, written by `livingdex build`. */
export interface EvoNode {
  species: string;
  /** Null where any form of the species qualifies. */
  form: string | null;
  name: string;
}

export interface EvoEdge {
  from: EvoNode;
  to: EvoNode;
  /** In this file's game; never empty. */
  conditions: string[];
}

export interface Evolutions {
  chains: { edges: EvoEdge[] }[];
  /** Form slug -> its chain and the indices of the edges in its line. */
  lines: Record<string, { chain: number; edges: number[] }>;
}

// One lazily loaded chunk per game.
const modules = import.meta.glob<{ default: Evolutions }>("../../data/evolutions/*.json");
const pending = new Map<GameId, Promise<Evolutions | null>>();

/**
 * Loaded once per game, on the first slot tapped. A failure resolves null and
 * is forgotten, so the next tap retries instead of the whole session going
 * without evolution lines.
 */
export function loadEvolutions(game: GameId): Promise<Evolutions | null> {
  let load = pending.get(game);
  if (!load) {
    load = modules[`../../data/evolutions/${game}.json`]()
      .then((m) => m.default)
      .catch(() => {
        pending.delete(game);
        return null;
      });
    pending.set(game, load);
  }
  return load;
}

export type EvoStep = EvoEdge;

/** A form's line, as the edges of its chain. */
export function lineOf(data: Evolutions, form: string): EvoStep[] {
  const line = data.lines[form];
  if (!line) return [];
  const edges = data.chains[line.chain].edges;
  return line.edges.map((i) => edges[i]);
}

export interface EvoStage {
  node: EvoNode;
  /** 1 for the first form; branches share a number (every Eeveelution is 2). */
  stage: number;
  /** What reaches it; empty for the first form. */
  conditions: string[];
}

const nodeId = (n: EvoNode) => `${n.species}/${n.form ?? ""}`;

/**
 * A line as numbered stages, each Pokémon once. Every line is a tree with one
 * root (the pipeline tests guarantee it); edges are in chain order, not walk
 * order, so this sweeps until nothing new is placed.
 */
export function stagesOf(steps: EvoStep[]): EvoStage[] {
  if (steps.length === 0) return [];

  const reached = new Set(steps.map((s) => nodeId(s.to)));
  const root = (steps.find((s) => !reached.has(nodeId(s.from))) ?? steps[0]).from;
  const stages: EvoStage[] = [{ node: root, stage: 1, conditions: [] }];
  const depth = new Map([[nodeId(root), 1]]);

  for (let placed = true; placed; ) {
    placed = false;
    for (const step of steps) {
      const from = depth.get(nodeId(step.from));
      if (from === undefined || depth.has(nodeId(step.to))) continue;
      depth.set(nodeId(step.to), from + 1);
      stages.push({ node: step.to, stage: from + 1, conditions: step.conditions });
      placed = true;
    }
  }
  // Stable, so a stage's Pokémon keep the chain's order.
  return stages.sort((a, b) => a.stage - b.stage);
}

/**
 * The slot a node occupies in this layout, if any: an evolution can lead out
 * of the game. A node with no form matches any form of its species.
 */
export function entryFor(layout: Layout, node: EvoNode): PlacedEntry | null {
  return (
    layout.entries.find((e) => (node.form ? e.form === node.form : e.species === node.species)) ??
    null
  );
}

/**
 * The catalogue's entry for a node whether or not a setting placed it, so a
 * line can picture an evolution it does not link to (Sneasler in Paldea).
 */
export function pictureFor(catalog: Catalog, node: EvoNode): Entry | null {
  for (const section of catalog.sections) {
    const found = section.entries.find((e) =>
      node.form ? e.form === node.form : e.species === node.species,
    );
    if (found) return found;
  }
  return null;
}
