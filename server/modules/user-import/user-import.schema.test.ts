import { describe, expect, it } from "vitest";
import type { ParsedRow } from "./user-import.types";
import { validateImportRow } from "./user-import.schema";

function row(overrides: Partial<ParsedRow> = {}): ParsedRow {
  return {
    firstName: "Aina",
    lastName: "Roca",
    email: "aina@example.com",
    password: "secret123",
    ...overrides,
  };
}

describe("validateImportRow", () => {
  it("accepts a valid local row and returns the password", () => {
    const result = validateImportRow(row(), "local");
    expect(result).toEqual({
      ok: true,
      email: "aina@example.com",
      firstName: "Aina",
      lastName: "Roca",
      password: "secret123",
    });
  });

  it("accepts a valid Google row and ignores the password column", () => {
    const result = validateImportRow(row({ password: "irrelevant" }), "google");
    expect(result).toEqual({
      ok: true,
      email: "aina@example.com",
      firstName: "Aina",
      lastName: "Roca",
    });
    expect(result.ok && "password" in result).toBe(false);
  });

  it("rejects a missing first name", () => {
    expect(validateImportRow(row({ firstName: "" }), "local")).toEqual({
      ok: false,
      reason: "missing-name",
    });
  });

  it("rejects a missing last name", () => {
    expect(validateImportRow(row({ lastName: "" }), "local")).toEqual({
      ok: false,
      reason: "missing-name",
    });
  });

  it("rejects a malformed email", () => {
    expect(validateImportRow(row({ email: "not-an-email" }), "local")).toEqual({
      ok: false,
      reason: "invalid-email",
    });
  });

  it("rejects an empty password in local mode", () => {
    expect(validateImportRow(row({ password: "" }), "local")).toEqual({
      ok: false,
      reason: "missing-password",
    });
  });

  it("rejects a password under 8 characters in local mode", () => {
    expect(validateImportRow(row({ password: "short" }), "local")).toEqual({
      ok: false,
      reason: "password-too-short",
    });
  });

  it("does not require a password in Google mode even when empty", () => {
    const result = validateImportRow(row({ password: "" }), "google");
    expect(result.ok).toBe(true);
  });
});
