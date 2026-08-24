import { createUser, listUsers } from "@/server/modules/users/users.service";
import { ConflictError } from "@/server/shared/errors";
import { parseUserImportRows } from "./user-import.parser";
import { validateImportRow } from "./user-import.schema";
import type { ImportMode, ImportSummary, SkipReason } from "./user-import.types";

/**
 * Parses an iEduca/G-Suite CSV export and add-only-imports its rows as
 * users, for a single global mode (local or Google) applied to the whole
 * file. Never updates or deletes an existing user. Reuses `createUser` as
 * the single write path — the same validated, hashed, duplicate-checked
 * flow the interactive "create user" form uses — so this service's own
 * pre-check (against a pre-fetched set of existing emails) is the primary
 * dedupe mechanism, and `createUser`'s own ConflictError is a same-request
 * race safety net, not the main path.
 */
export async function importUsers(text: string, mode: ImportMode): Promise<ImportSummary> {
  const { rows, encodingWarning } = parseUserImportRows(text);

  const existingUsers = await listUsers();
  const dbEmails = new Set(existingUsers.map((u) => u.email.toLowerCase()));
  const seenInFile = new Set<string>();

  const skipCounts = new Map<SkipReason, number>();
  function bumpSkip(reason: SkipReason) {
    skipCounts.set(reason, (skipCounts.get(reason) ?? 0) + 1);
  }

  let created = 0;

  for (const row of rows) {
    const validated = validateImportRow(row, mode);
    if (!validated.ok) {
      bumpSkip(validated.reason);
      continue;
    }

    const emailKey = validated.email.toLowerCase();
    if (dbEmails.has(emailKey)) {
      bumpSkip("duplicate-in-db");
      continue;
    }
    if (seenInFile.has(emailKey)) {
      bumpSkip("duplicate-in-file");
      continue;
    }

    try {
      await createUser({
        email: validated.email,
        firstName: validated.firstName,
        lastName: validated.lastName,
        loginMethod: mode,
        isAdmin: false,
        password: mode === "local" ? validated.password : undefined,
      });
    } catch (error) {
      if (error instanceof ConflictError) {
        bumpSkip("duplicate-in-db");
        continue;
      }
      throw error;
    }

    seenInFile.add(emailKey);
    created++;
  }

  return {
    created,
    skipped: Array.from(skipCounts.entries()).map(([reason, count]) => ({ reason, count })),
    encodingWarning,
  };
}
