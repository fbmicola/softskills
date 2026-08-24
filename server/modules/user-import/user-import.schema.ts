import { z } from "zod";
import type { ImportMode, ParsedRow, SkipReason } from "./user-import.types";

// Same minimum createUserSchema requires for a local user's password, so a
// row that would fail createUser's own validation is caught here with a
// specific, predictable reason instead of a generic thrown error.
const MIN_PASSWORD_LENGTH = 8;

const emailSchema = z.string().email();

export type ValidatedRow =
  | { ok: true; email: string; firstName: string; lastName: string; password?: string }
  | { ok: false; reason: SkipReason };

/**
 * Validates a single parsed row for the given import mode. Pure — no DB
 * access, no dedupe (that's the service's job, since it needs cross-row
 * state). Google mode never reads the password column at all.
 */
export function validateImportRow(row: ParsedRow, mode: ImportMode): ValidatedRow {
  if (!row.firstName || !row.lastName) {
    return { ok: false, reason: "missing-name" };
  }

  const email = emailSchema.safeParse(row.email);
  if (!email.success) {
    return { ok: false, reason: "invalid-email" };
  }

  if (mode === "google") {
    return { ok: true, email: email.data, firstName: row.firstName, lastName: row.lastName };
  }

  if (!row.password) {
    return { ok: false, reason: "missing-password" };
  }
  if (row.password.length < MIN_PASSWORD_LENGTH) {
    return { ok: false, reason: "password-too-short" };
  }

  return {
    ok: true,
    email: email.data,
    firstName: row.firstName,
    lastName: row.lastName,
    password: row.password,
  };
}
