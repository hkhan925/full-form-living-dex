import { describe, expect, it } from "vitest";
import { bulbapediaTitle, bulbapediaUrl } from "./bulbapedia";

const wiki = "https://bulbapedia.bulbagarden.net/wiki";

describe("the Bulbapedia title of a species", () => {
  it("is the slug capitalised when nothing was lost", () => {
    expect(bulbapediaTitle("chikorita")).toBe("Chikorita");
    expect(bulbapediaTitle("porygon2")).toBe("Porygon2");
  });

  it("opens a hyphen back out into the space it stood for", () => {
    expect(bulbapediaTitle("great-tusk")).toBe("Great Tusk");
    expect(bulbapediaTitle("iron-valiant")).toBe("Iron Valiant");
    expect(bulbapediaTitle("tapu-koko")).toBe("Tapu Koko");
  });

  it("keeps the hyphens that were always hyphens", () => {
    // The pair the derivation cannot tell apart on its own: "wo-chien" and
    // "great-tusk" are the same shape and resolve differently.
    expect(bulbapediaTitle("wo-chien")).toBe("Wo-Chien");
    expect(bulbapediaTitle("kommo-o")).toBe("Kommo-o");
    expect(bulbapediaTitle("porygon-z")).toBe("Porygon-Z");
    expect(bulbapediaTitle("ho-oh")).toBe("Ho-Oh");
  });

  it("puts back the punctuation the slug dropped", () => {
    expect(bulbapediaTitle("mr-mime")).toBe("Mr. Mime");
    expect(bulbapediaTitle("mime-jr")).toBe("Mime Jr.");
    expect(bulbapediaTitle("type-null")).toBe("Type: Null");
    expect(bulbapediaTitle("flabebe")).toBe("Flabébé");
  });

  it("uses a straight apostrophe, which is the one Bulbapedia files under", () => {
    expect(bulbapediaTitle("farfetchd")).toBe("Farfetch'd");
    expect(bulbapediaTitle("sirfetchd")).toBe("Sirfetch'd");
  });

  it("writes Nidoran with the gender symbol rather than the letter", () => {
    expect(bulbapediaTitle("nidoran-f")).toBe("Nidoran♀");
    expect(bulbapediaTitle("nidoran-m")).toBe("Nidoran♂");
  });
});

describe("the Bulbapedia URL", () => {
  it("names the page and says it is a species", () => {
    expect(bulbapediaUrl("pikachu")).toBe(`${wiki}/Pikachu_(Pok%C3%A9mon)`);
  });

  it("joins a multi-word name with underscores", () => {
    expect(bulbapediaUrl("great-tusk")).toBe(
      `${wiki}/Great_Tusk_(Pok%C3%A9mon)`,
    );
  });

  it("escapes what a URL cannot carry literally", () => {
    expect(bulbapediaUrl("nidoran-f")).toBe(
      `${wiki}/Nidoran%E2%99%80_(Pok%C3%A9mon)`,
    );
    expect(bulbapediaUrl("flabebe")).toBe(
      `${wiki}/Flab%C3%A9b%C3%A9_(Pok%C3%A9mon)`,
    );
    expect(bulbapediaUrl("type-null")).toBe(`${wiki}/Type%3A_Null_(Pok%C3%A9mon)`);
  });

  it("leaves the apostrophe alone, which MediaWiki accepts", () => {
    expect(bulbapediaUrl("farfetchd")).toBe(`${wiki}/Farfetch'd_(Pok%C3%A9mon)`);
  });
});
