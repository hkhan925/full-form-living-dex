import { describe, expect, it } from "vitest";
import { checklist, toCsv } from "./export";
import { computeLayout, defaultSettings } from "./layout";
import { CATALOGS } from "./testCatalogs";

const za = computeLayout(CATALOGS["legends-za"], defaultSettings());

describe("checklist", () => {
  it("has a row per slot, in box order", () => {
    const rows = checklist(za, null);
    expect(rows).toHaveLength(za.entries.length);
    expect(rows[0]).toMatchObject({ box: 1, slot: 1, number: 1 });
    expect(rows[0]).not.toHaveProperty("caught");
  });

  it("names the form apart from the species", () => {
    const rows = checklist(za, null);
    const female = rows.find((r) => r.form === "♀");
    expect(female?.name).not.toContain("(");
  });

  it("marks caught slots only when tracking", () => {
    const rows = checklist(za, new Set([za.entries[0].id]));
    expect(rows[0].caught).toBe(true);
    expect(rows[1].caught).toBe(false);
  });
});

describe("toCsv", () => {
  it("writes a header and quotes what needs it", () => {
    const csv = toCsv([
      { box: 1, slot: 2, dex: "Lumiose", number: 7, name: 'Mr. "Mime"', form: "Galar, ♀" },
    ]);
    expect(csv.split("\r\n")).toEqual([
      "﻿box,slot,dex,number,name,form",
      '1,2,Lumiose,7,"Mr. ""Mime""","Galar, ♀"',
      "",
    ]);
  });

  it("adds a caught column when tracking", () => {
    const csv = toCsv([
      { box: 1, slot: 1, dex: "L", number: null, name: "A", form: "", caught: true },
    ]);
    expect(csv).toContain("form,caught\r\n1,1,L,,A,,yes");
  });
});
