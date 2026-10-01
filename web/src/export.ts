import { formLabel } from "./format";
import type { Layout } from "./layout";

export interface ChecklistRow {
  box: number;
  slot: number;
  dex: string;
  number: number | null;
  name: string;
  form: string;
  /** Undefined unless caught tracking is on. */
  caught?: boolean;
}

/** The layout on screen as rows, one per slot, in box order. */
export function checklist(layout: Layout, caught: ReadonlySet<string> | null): ChecklistRow[] {
  const labels = new Map(layout.sections.map((s) => [s.dex, s.label]));
  return layout.entries.map((e) => ({
    box: e.box,
    slot: e.slot,
    dex: labels.get(e.dex) ?? e.dex,
    number: e.dex_no,
    name: e.species_name,
    form: formLabel(e.display_name) ?? "",
    ...(caught && { caught: caught.has(e.id) }),
  }));
}

const cell = (value: string | number | null) => {
  const text = value == null ? "" : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

export function toCsv(rows: ChecklistRow[]): string {
  const tracked = rows.some((r) => r.caught !== undefined);
  const head = ["box", "slot", "dex", "number", "name", "form", ...(tracked ? ["caught"] : [])];
  const lines = rows.map((r) =>
    [r.box, r.slot, r.dex, r.number, r.name, r.form, ...(tracked ? [r.caught ? "yes" : ""] : [])]
      .map(cell)
      .join(","),
  );
  // Excel reads a file without the byte order mark as ANSI and mangles é and ♀.
  return `﻿${[head.join(","), ...lines].join("\r\n")}\r\n`;
}

export function downloadCsv(filename: string, rows: ChecklistRow[]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string | number | null) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = String(text);
  return node;
};

/** One table per box, with a box to tick, printed on its own and removed after. */
export function printChecklist(title: string, rows: ChecklistRow[]) {
  const sheet = el("div");
  sheet.className = "print-sheet";
  sheet.append(el("h1", title));
  const boxes = new Map<number, ChecklistRow[]>();
  for (const r of rows) {
    if (!boxes.has(r.box)) boxes.set(r.box, []);
    boxes.get(r.box)!.push(r);
  }
  for (const [box, slots] of boxes) {
    const table = el("table");
    table.className = "print-sheet__box";
    table.append(el("caption", `Box ${box} · ${slots[0].dex}`));
    for (const r of slots) {
      const tr = el("tr");
      tr.append(
        el("td", r.slot),
        el("td", r.number == null ? "" : String(r.number).padStart(3, "0")),
        el("td", r.name),
        el("td", r.form),
        el("td", r.caught ? "☑" : "☐"),
      );
      table.append(tr);
    }
    sheet.append(table);
  }
  document.body.append(sheet);
  const done = () => {
    sheet.remove();
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  window.print();
}
