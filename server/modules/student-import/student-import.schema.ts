import { createStudentSchema } from "@/server/modules/students/students.schema";
import type { ParsedRow } from "./student-import.types";

/**
 * Validates a single parsed row using the same field rules as manually
 * created students (required first/last name, optional-but-valid email).
 * Returns the validated fields, or null when the row should be ignored
 * (e.g. missing/unparseable name, or an invalid email) rather than block the
 * rest of the import.
 */
export function validateParsedRow(
  row: ParsedRow,
): { firstName: string; lastName: string; email: string | null } | null {
  const result = createStudentSchema.safeParse({
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
  });

  if (!result.success) return null;

  return {
    firstName: result.data.firstName,
    lastName: result.data.lastName,
    email: result.data.email,
  };
}
