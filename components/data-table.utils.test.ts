import { describe, expect, it } from "vitest";
import { compareValues, paginate, sortRows } from "./data-table.utils";

describe("compareValues", () => {
  it("compares numbers numerically", () => {
    expect(compareValues(2, 10)).toBeLessThan(0);
    expect(compareValues(10, 2)).toBeGreaterThan(0);
    expect(compareValues(5, 5)).toBe(0);
  });

  it("compares text case-insensitively", () => {
    expect(compareValues("banana", "Apple")).toBeGreaterThan(0);
    expect(compareValues("apple", "APPLE")).toBe(0);
  });

  it("sorts null/undefined after any defined value, both directions", () => {
    expect(compareValues(null, "a")).toBeGreaterThan(0);
    expect(compareValues("a", null)).toBeLessThan(0);
    expect(compareValues(undefined, 5)).toBeGreaterThan(0);
    expect(compareValues(5, undefined)).toBeLessThan(0);
    expect(compareValues(null, undefined)).toBe(0);
  });
});

describe("sortRows", () => {
  interface Row {
    id: string;
    name: string | null;
    score: number | null;
  }

  const rows: Row[] = [
    { id: "c", name: "Carla", score: 5 },
    { id: "a", name: "Anna", score: null },
    { id: "b", name: "Bru", score: 10 },
    { id: "d", name: null, score: 2 },
  ];

  it("sorts ascending", () => {
    const result = sortRows(rows, (r) => r.name, "asc").map((r) => r.id);
    // "d" has a null name → sorts last regardless of direction.
    expect(result).toEqual(["a", "b", "c", "d"]);
  });

  it("sorts descending, keeping empty values last", () => {
    const result = sortRows(rows, (r) => r.name, "desc").map((r) => r.id);
    expect(result).toEqual(["c", "b", "a", "d"]);
  });

  it("keeps empty-value rows last for a numeric accessor too", () => {
    const ascending = sortRows(rows, (r) => r.score, "asc").map((r) => r.id);
    expect(ascending).toEqual(["d", "c", "b", "a"]);
    const descending = sortRows(rows, (r) => r.score, "desc").map((r) => r.id);
    expect(descending).toEqual(["b", "c", "d", "a"]);
  });

  it("is stable for equal keys", () => {
    const tied: Row[] = [
      { id: "1", name: "Same", score: 1 },
      { id: "2", name: "Same", score: 2 },
      { id: "3", name: "Same", score: 3 },
    ];
    const result = sortRows(tied, (r) => r.name, "asc").map((r) => r.id);
    expect(result).toEqual(["1", "2", "3"]);
  });
});

describe("paginate", () => {
  const rows = Array.from({ length: 45 }, (_, i) => i + 1);

  it("slices the default page", () => {
    const result = paginate(rows, 1, 20);
    expect(result.pageRows).toEqual(rows.slice(0, 20));
    expect(result.totalPages).toBe(3);
    expect(result.page).toBe(1);
  });

  it("slices a middle and the last (partial) page", () => {
    expect(paginate(rows, 2, 20).pageRows).toEqual(rows.slice(20, 40));
    expect(paginate(rows, 3, 20).pageRows).toEqual(rows.slice(40, 45));
  });

  it("returns everything on one page for 'all'", () => {
    const result = paginate(rows, 1, "all");
    expect(result.pageRows).toEqual(rows);
    expect(result.totalPages).toBe(1);
    expect(result.page).toBe(1);
  });

  it("clamps an out-of-range page down into range", () => {
    const result = paginate(rows, 99, 20);
    expect(result.page).toBe(3);
    expect(result.pageRows).toEqual(rows.slice(40, 45));
  });

  it("clamps a page below 1 up to 1", () => {
    const result = paginate(rows, 0, 20);
    expect(result.page).toBe(1);
  });

  it("computes totalPages correctly at an exact multiple of pageSize", () => {
    const exact = Array.from({ length: 40 }, (_, i) => i);
    const result = paginate(exact, 1, 20);
    expect(result.totalPages).toBe(2);
  });

  it("handles an empty row set as a single empty page", () => {
    const result = paginate([], 1, 20);
    expect(result.pageRows).toEqual([]);
    expect(result.totalPages).toBe(1);
    expect(result.page).toBe(1);
  });
});
