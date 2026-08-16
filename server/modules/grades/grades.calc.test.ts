import { describe, expect, it } from "vitest";
import {
  finalScore,
  groupAverage,
  roundHalfUp,
  type CompetencyWeight,
  type FinalScore,
} from "./grades.calc";

describe("roundHalfUp", () => {
  it("rounds down below .5 and up from .5", () => {
    expect(roundHalfUp(7.4)).toBe(7);
    expect(roundHalfUp(7.5)).toBe(8);
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(0.49)).toBe(0);
    expect(roundHalfUp(0.5)).toBe(1);
    expect(roundHalfUp(10)).toBe(10);
    expect(roundHalfUp(0)).toBe(0);
  });
});

const comps: CompetencyWeight[] = [
  { groupCompetencyId: "a", weight: 60 },
  { groupCompetencyId: "b", weight: 40 },
];

describe("finalScore", () => {
  it("computes the weighted average with a precise raw and rounded display", () => {
    // 8.0*60 + 6.5*40 = 480 + 260 = 740 → /100 = 7.4 → rounds to 7
    const result = finalScore(comps, new Map([["a", 8], ["b", 6.5]]));
    expect(result).toEqual({ raw: 7.4, rounded: 7 });
  });

  it("rounds the boundary half-up (7.5 → 8)", () => {
    // 8*60 + 6.75*40 = 480 + 270 = 750 → 7.5 → 8
    const result = finalScore(comps, new Map([["a", 8], ["b", 6.75]]));
    expect(result?.raw).toBe(7.5);
    expect(result?.rounded).toBe(8);
  });

  it("returns null when any assigned competency is ungraded (no partial average)", () => {
    expect(finalScore(comps, new Map([["a", 8]]))).toBeNull();
    expect(finalScore(comps, new Map())).toBeNull();
  });

  it("returns null when the group has no competencies", () => {
    expect(finalScore([], new Map())).toBeNull();
  });

  it("handles a single competency weighted 100", () => {
    const one: CompetencyWeight[] = [{ groupCompetencyId: "x", weight: 100 }];
    expect(finalScore(one, new Map([["x", 9.3]]))).toEqual({ raw: 9.3, rounded: 9 });
  });

  it("reflects a weight change immediately (derived, not stored)", () => {
    const grades = new Map([["a", 10], ["b", 0]]);
    expect(finalScore(comps, grades)?.raw).toBe(6); // 10*60 + 0*40 = 600 → 6
    const swapped: CompetencyWeight[] = [
      { groupCompetencyId: "a", weight: 40 },
      { groupCompetencyId: "b", weight: 60 },
    ];
    expect(finalScore(swapped, grades)?.raw).toBe(4); // 10*40 + 0*60 = 400 → 4
  });
});

describe("groupAverage", () => {
  it("averages the rounded finals of complete students, rounded half-up", () => {
    const finals: (FinalScore | null)[] = [
      { raw: 7.4, rounded: 7 },
      { raw: 8.5, rounded: 9 },
      null, // incomplete — excluded
    ];
    // (7 + 9) / 2 = 8
    expect(groupAverage(finals)).toBe(8);
  });

  it("rounds the group average half-up", () => {
    const finals: (FinalScore | null)[] = [
      { raw: 7, rounded: 7 },
      { raw: 8, rounded: 8 },
    ];
    // (7 + 8) / 2 = 7.5 → 8
    expect(groupAverage(finals)).toBe(8);
  });

  it("returns null when no student is complete", () => {
    expect(groupAverage([null, null])).toBeNull();
    expect(groupAverage([])).toBeNull();
  });
});
