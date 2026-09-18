import { describe, expect, it } from "vitest";
import { fold } from "./search";

describe("folding a name down to what can be typed", () => {
  it("drops accents", () => {
    expect(fold("Flabébé")).toBe("flabebe");
  });

  it("closes an apostrophe up rather than splitting the word", () => {
    // Both kinds: the straight one someone types, and the typographic one the
    // name is actually spelt with.
    expect(fold("Farfetch’d")).toBe("farfetchd");
    expect(fold("Farfetch'd")).toBe("farfetchd");
  });

  it("turns everything else it cannot type into a space", () => {
    expect(fold("Mr. Mime")).toBe("mr mime");
    expect(fold("Type: Null")).toBe("type null");
    expect(fold("mr-mime")).toBe("mr mime");
  });

  it("leaves an ordinary name alone but for its case", () => {
    expect(fold("Wo-Chien")).toBe("wo chien");
    expect(fold("Great Tusk")).toBe("great tusk");
  });

  it("drops a gender symbol entirely, which is why the slug still matters", () => {
    // "nidoran f" can only reach this species through the slug "nidoran-f".
    expect(fold("Nidoran♀")).toBe("nidoran");
    expect(fold("nidoran-f")).toBe("nidoran f");
  });
});
