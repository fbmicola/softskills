import { create as createStudentRow, listByGroup } from "@/server/modules/students/students.repository";
import { parseIedukaRoster } from "./student-import.parser";
import { validateParsedRow } from "./student-import.schema";
import type { ImportSummary } from "./student-import.types";

/**
 * Parses an iEduca roster export and add-only-imports its rows into a
 * group: never updates or deletes an existing student. A row whose email
 * already belongs to a student in the group — including one inserted
 * earlier in this same import — is skipped; a row with a missing or
 * unparseable name is ignored. Returns a summary of added/skipped/ignored
 * counts for the caller to report in Catalan.
 */
export async function importStudents(groupId: string, html: string): Promise<ImportSummary> {
  const rows = parseIedukaRoster(html);

  const existing = await listByGroup(groupId);
  const knownEmails = new Set(
    existing.filter((s) => s.email).map((s) => s.email!.toLowerCase()),
  );

  const summary: ImportSummary = { added: 0, skipped: 0, ignored: 0 };

  for (const row of rows) {
    const validated = validateParsedRow(row);
    if (!validated) {
      summary.ignored++;
      continue;
    }

    const emailKey = validated.email?.toLowerCase() ?? null;
    if (emailKey && knownEmails.has(emailKey)) {
      summary.skipped++;
      continue;
    }

    await createStudentRow(groupId, {
      firstName: validated.firstName,
      lastName: validated.lastName,
      email: validated.email,
      birthDate: null,
      locality: null,
      postalAddress: null,
      promotes: false,
    });

    if (emailKey) knownEmails.add(emailKey);
    summary.added++;
  }

  return summary;
}
