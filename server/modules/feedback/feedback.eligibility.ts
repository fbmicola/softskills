// Pure, DB-free eligibility check (mirrors feedback.template.ts). A student
// is eligible only with a complete final score AND an email on file.
// Missing grades is reported first when both are missing — grading precedes
// the email question.

import type { MatrixRow } from "@/server/modules/grades/grades.types";

export type EligibilityReason = "missing-grades" | "missing-email";

export type Eligibility = { eligible: true } | { eligible: false; reason: EligibilityReason };

export function checkEligibility(row: MatrixRow, email: string | null): Eligibility {
  if (!row.final) return { eligible: false, reason: "missing-grades" };
  if (!email) return { eligible: false, reason: "missing-email" };
  return { eligible: true };
}
