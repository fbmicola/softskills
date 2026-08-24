import { describe, expect, it } from "vitest";
import { applyPlaceholders, findPlaceholders, hasOnlyAllowedPlaceholders } from "./feedback-template";

describe("findPlaceholders", () => {
  it("finds every bracketed token", () => {
    expect(findPlaceholders("Hola {nom}, benvingut a {grup}!")).toEqual(["nom", "grup"]);
  });

  it("returns an empty array when there are none", () => {
    expect(findPlaceholders("Sense placeholders.")).toEqual([]);
  });
});

describe("hasOnlyAllowedPlaceholders", () => {
  it("accepts text with only {nom}/{grup}", () => {
    expect(hasOnlyAllowedPlaceholders("Hola {nom}, del grup {grup}.")).toBe(true);
  });

  it("accepts text with no placeholders at all", () => {
    expect(hasOnlyAllowedPlaceholders("Text pla.")).toBe(true);
  });

  it("rejects an unknown placeholder", () => {
    expect(hasOnlyAllowedPlaceholders("Hola {nombre}!")).toBe(false);
  });
});

describe("applyPlaceholders", () => {
  it("substitutes {nom} and {grup}", () => {
    expect(applyPlaceholders("Hola {nom}, del grup {grup}.", { nom: "Aina", grup: "2n A" })).toBe(
      "Hola Aina, del grup 2n A.",
    );
  });

  it("substitutes repeated occurrences", () => {
    expect(applyPlaceholders("{nom} {nom}", { nom: "Aina", grup: "2n A" })).toBe("Aina Aina");
  });

  it("leaves text without placeholders unchanged", () => {
    expect(applyPlaceholders("Text pla.", { nom: "Aina", grup: "2n A" })).toBe("Text pla.");
  });
});
