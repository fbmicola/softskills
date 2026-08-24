import { describe, expect, it } from "vitest";
import { buildScoreHistogram, meanOfAverages, mergeActivity } from "./dashboard.service";

describe("buildScoreHistogram", () => {
  it("buckets raw scores into the four bands using half-up rounding", () => {
    // 3.9→4 (0-4), 4.5→5 (5-6), 6.4→6 (5-6), 6.5→7 (7-8), 8.9→9 (9-10), 10→10 (9-10)
    const histogram = buildScoreHistogram([3.9, 4.5, 6.4, 6.5, 8.9, 10]);
    expect(histogram).toEqual([
      { band: "0-4", count: 1 },
      { band: "5-6", count: 2 },
      { band: "7-8", count: 1 },
      { band: "9-10", count: 2 },
    ]);
  });

  it("returns all bands at 0 when there are no complete scores", () => {
    expect(buildScoreHistogram([])).toEqual([
      { band: "0-4", count: 0 },
      { band: "5-6", count: 0 },
      { band: "7-8", count: 0 },
      { band: "9-10", count: 0 },
    ]);
  });
});

describe("mergeActivity", () => {
  it("merges the three sources ordered by timestamp, most recent first", () => {
    const users = [
      { id: "u1", firstName: "Anna", lastName: "Puig", createdAt: new Date("2026-01-01T10:00:00Z") },
    ];
    const feedbackSends = [
      {
        id: "f1",
        groupId: "g1",
        groupName: "1r A",
        status: "sent",
        createdAt: new Date("2026-01-03T10:00:00Z"),
      },
    ];
    const snapshots = [
      {
        id: "s1",
        groupId: "g1",
        groupName: "1r A",
        snapshotDate: new Date("2026-01-02T00:00:00Z"),
      },
    ];

    const merged = mergeActivity(users, feedbackSends, snapshots);

    expect(merged.map((e) => e.type)).toEqual(["feedback-sent", "snapshot-saved", "user-created"]);
  });

  it("returns an empty list when every source is empty", () => {
    expect(mergeActivity([], [], [])).toEqual([]);
  });
});

describe("meanOfAverages", () => {
  it("rounds the mean of present averages half-up", () => {
    expect(meanOfAverages([7, 8])).toBe(8); // 7.5 → 8
    expect(meanOfAverages([6, 7, 8])).toBe(7);
  });

  it("ignores null entries", () => {
    expect(meanOfAverages([null, 8, null])).toBe(8);
  });

  it("returns null when every entry is null (no tutored group has an average yet)", () => {
    expect(meanOfAverages([null, null])).toBeNull();
  });

  it("returns null for an empty list (no tutored groups)", () => {
    expect(meanOfAverages([])).toBeNull();
  });
});
