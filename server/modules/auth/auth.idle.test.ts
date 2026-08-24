import { describe, expect, it } from "vitest";
import { isSessionIdle } from "./auth.idle";

const NOW = 1_700_000_000_000; // arbitrary fixed instant, in ms

describe("isSessionIdle", () => {
  it("is idle when now is beyond lastActivityAt + timeout", () => {
    const lastActivityAt = NOW - 6 * 60 * 1000; // 6 minutes ago
    expect(isSessionIdle(lastActivityAt, 0, 5, NOW)).toBe(true);
  });

  it("is not idle when now is within lastActivityAt + timeout", () => {
    const lastActivityAt = NOW - 4 * 60 * 1000; // 4 minutes ago
    expect(isSessionIdle(lastActivityAt, 0, 5, NOW)).toBe(false);
  });

  it("is not idle exactly at the boundary (strictly greater-than, not >=)", () => {
    const lastActivityAt = NOW - 5 * 60 * 1000; // exactly 5 minutes ago
    expect(isSessionIdle(lastActivityAt, 0, 5, NOW)).toBe(false);
  });

  it("falls back to issuedAtSeconds when lastActivityAt is undefined", () => {
    const issuedAtSeconds = (NOW - 6 * 60 * 1000) / 1000; // 6 minutes ago, in seconds
    expect(isSessionIdle(undefined, issuedAtSeconds, 5, NOW)).toBe(true);
  });

  it("is not idle when falling back to a recent issuedAtSeconds", () => {
    const issuedAtSeconds = (NOW - 4 * 60 * 1000) / 1000; // 4 minutes ago
    expect(isSessionIdle(undefined, issuedAtSeconds, 5, NOW)).toBe(false);
  });
});
