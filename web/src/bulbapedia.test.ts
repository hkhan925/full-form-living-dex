import { describe, expect, it } from "vitest";
import { bulbapediaUrl } from "./bulbapedia";

const wiki = "https://bulbapedia.bulbagarden.net/wiki";

describe("the Bulbapedia URL of a species", () => {
  it("names the page and says it is a species", () => {
    expect(bulbapediaUrl("Pikachu")).toBe(`${wiki}/Pikachu_(Pok%C3%A9mon)`);
  });

  it("joins a multi-word name with underscores", () => {
    expect(bulbapediaUrl("Great Tusk")).toBe(`${wiki}/Great_Tusk_(Pok%C3%A9mon)`);
  });

  it("straightens the apostrophe, which is the one Bulbapedia files under", () => {
    // The whole reason this module is not a one-liner: PokeAPI writes
    // Farfetch’d typographically and that title is only a redirect.
    expect(bulbapediaUrl("Farfetch’d")).toBe(
      `${wiki}/Farfetch'd_(Pok%C3%A9mon)`,
    );
  });

  it("escapes what a URL cannot carry literally", () => {
    expect(bulbapediaUrl("Nidoran♀")).toBe(
      `${wiki}/Nidoran%E2%99%80_(Pok%C3%A9mon)`,
    );
    expect(bulbapediaUrl("Flabébé")).toBe(
      `${wiki}/Flab%C3%A9b%C3%A9_(Pok%C3%A9mon)`,
    );
    expect(bulbapediaUrl("Type: Null")).toBe(`${wiki}/Type%3A_Null_(Pok%C3%A9mon)`);
  });
});
