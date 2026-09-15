import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isLockedOut, recordFailure, recordSuccess } from "./login-rate-limit";

describe("login-rate-limit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("locks out an IP after 5 consecutive failures", () => {
    const ip = "203.0.113.10";
    for (let i = 0; i < 4; i++) recordFailure(ip);
    expect(isLockedOut(ip)).toBe(false);

    recordFailure(ip); // 5th failure
    expect(isLockedOut(ip)).toBe(true);
  });

  it("resets the counter on a successful sign-in", () => {
    const ip = "203.0.113.11";
    for (let i = 0; i < 4; i++) recordFailure(ip);
    recordSuccess(ip);

    recordFailure(ip); // would have been the 5th failure without the reset
    expect(isLockedOut(ip)).toBe(false);
  });

  it("lifts the lockout once the 15-minute window elapses", () => {
    const ip = "203.0.113.12";
    for (let i = 0; i < 5; i++) recordFailure(ip);
    expect(isLockedOut(ip)).toBe(true);

    vi.advanceTimersByTime(15 * 60 * 1000 - 1);
    expect(isLockedOut(ip)).toBe(true);

    vi.advanceTimersByTime(2);
    expect(isLockedOut(ip)).toBe(false);
  });

  it("does not let one IP's failures lock out a different IP", () => {
    const lockedIp = "203.0.113.13";
    const otherIp = "203.0.113.14";
    for (let i = 0; i < 5; i++) recordFailure(lockedIp);

    expect(isLockedOut(lockedIp)).toBe(true);
    expect(isLockedOut(otherIp)).toBe(false);
  });
});
