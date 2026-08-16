import { describe, expect, it } from "vitest";
import { competenciesMatch } from "./snapshots.match";

describe("competenciesMatch", () => {
  it("matches equal sets by identity regardless of order", () => {
    expect(competenciesMatch(["a", "b"], ["b", "a"])).toBe(true);
  });

  it("does not match when the sets differ", () => {
    expect(competenciesMatch(["a", "b"], ["a"])).toBe(false);
    expect(competenciesMatch(["a"], ["a", "b"])).toBe(false);
    expect(competenciesMatch(["a", "c"], ["a", "b"])).toBe(false);
  });

  it("never matches when a snapshot competency was deleted (null id)", () => {
    expect(competenciesMatch(["a", null], ["a", "b"])).toBe(false);
    expect(competenciesMatch([null], [])).toBe(false);
  });

  it("matches two empty sets", () => {
    expect(competenciesMatch([], [])).toBe(true);
  });
});
