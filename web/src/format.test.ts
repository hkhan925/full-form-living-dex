import { describe, expect, it } from "vitest";
import { formLabel, labelParts, spanLabel, spanParts } from "./format";
import type { PlacedEntry } from "./types";

/** Only the fields the span helpers read. */
const at = (box: number, slot: number): PlacedEntry =>
  ({ box, slot, position: (box - 1) * 30 + slot }) as PlacedEntry;

describe("spanLabel", () => {
  it("names both boxes when the run crosses a boundary", () => {
    // Alcremie's Berry Sweet starts at box 8 slot 23 and ends at box 9 slot 1.
    // Formatting it from one box number produced "Box 8 · 23–1", which reads as
    // a backwards range rather than a crossing.
    expect(spanLabel(at(8, 23), at(9, 1))).toBe(
      "Box 8 · slot 23 → Box 9 · slot 1",
    );
  });

  it("names the box once when the run stays inside it", () => {
    expect(spanLabel(at(8, 14), at(8, 22))).toBe("Box 8 · slots 14–22");
  });

  it("drops the range for a single slot", () => {
    expect(spanLabel(at(8, 14), at(8, 14))).toBe("Box 8 · slot 14");
  });

  it("handles a run spanning more than two boxes", () => {
    expect(spanLabel(at(8, 14), at(10, 16))).toBe(
      "Box 8 · slot 14 → Box 10 · slot 16",
    );
  });
});

describe("spanParts", () => {
  it("leads with the box range when the run crosses boxes", () => {
    expect(spanParts(at(8, 14), at(10, 16))).toEqual({
      lead: "Boxes 8–10",
      detail: "slot 14 → slot 16",
    });
  });

  it("leads with the box when the run is inside one", () => {
    expect(spanParts(at(6, 9), at(6, 12))).toEqual({
      lead: "Box 6",
      detail: "slots 9 – 12",
    });
  });

  it("leads with the box for a single slot", () => {
    expect(spanParts(at(6, 9), at(6, 9))).toEqual({
      lead: "Box 6",
      detail: "slot 9",
    });
  });
});

describe("formLabel", () => {
  it("pulls the distinguishing part out of a form name", () => {
    expect(formLabel("Alcremie (Ruby Cream Strawberry Sweet)")).toBe(
      "Ruby Cream Strawberry Sweet",
    );
    expect(formLabel("Squawkabilly (Green Plumage)")).toBe("Green Plumage");
  });

  it("returns null when there is nothing to distinguish", () => {
    expect(formLabel("Watchog")).toBeNull();
  });

  it("ignores a parenthesis that is not a trailing form", () => {
    expect(formLabel("Nidoran (male) variant")).toBeNull();
  });
});

describe("labelParts", () => {
  it("marks a bare symbol, which is how most species spell it", () => {
    expect(labelParts("♀")).toEqual([{ text: "♀", gender: "F" }]);
    expect(labelParts("♂")).toEqual([{ text: "♂", gender: "M" }]);
  });

  it("marks the word, which is how the seven form-gendered ones spell it", () => {
    expect(labelParts("Female")).toEqual([{ text: "Female", gender: "F" }]);
    expect(labelParts("Male")).toEqual([{ text: "Male", gender: "M" }]);
  });

  it("marks only the gender half of a label carrying two facts", () => {
    expect(labelParts("Hisuian, ♀")).toEqual([
      { text: "Hisuian", gender: null },
      { text: "♀", gender: "F" },
    ]);
  });

  it("leaves a comma'd label with no gender in it alone", () => {
    // Paldean Tauros is the one form written with a bracket of its own, which
    // expand.py rewrites into a comma. Nothing here may claim it.
    expect(labelParts("Paldean, Aqua Breed")).toEqual([
      { text: "Paldean", gender: null },
      { text: "Aqua Breed", gender: null },
    ]);
  });

  it("passes a long label through as one part", () => {
    expect(labelParts("Ruby Cream Strawberry Sweet")).toEqual([
      { text: "Ruby Cream Strawberry Sweet", gender: null },
    ]);
  });
});
