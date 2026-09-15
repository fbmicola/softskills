import { describe, expect, it } from "vitest";
import { getClientIp } from "./client-ip";

describe("getClientIp", () => {
  it("uses the first entry of x-forwarded-for when present", () => {
    const headers = { "x-forwarded-for": "203.0.113.5, 70.41.3.18, 150.172.238.178" };
    expect(getClientIp(headers)).toBe("203.0.113.5");
  });

  it("falls back to x-real-ip when x-forwarded-for is absent", () => {
    const headers = { "x-real-ip": "198.51.100.23" };
    expect(getClientIp(headers)).toBe("198.51.100.23");
  });

  it("falls back to 'unknown' when neither header is present", () => {
    expect(getClientIp({})).toBe("unknown");
  });

  it("falls back to 'unknown' when headers is null/undefined", () => {
    expect(getClientIp(null)).toBe("unknown");
    expect(getClientIp(undefined)).toBe("unknown");
  });

  it("trims whitespace around the extracted IP", () => {
    const headers = { "x-forwarded-for": "  203.0.113.5  , 70.41.3.18" };
    expect(getClientIp(headers)).toBe("203.0.113.5");
  });

  it("works with a Fetch Headers instance too", () => {
    const headers = new Headers({ "x-forwarded-for": "203.0.113.9" });
    expect(getClientIp(headers)).toBe("203.0.113.9");
  });
});
