import { describe, expect, it } from "vitest";
import type { MatrixRow } from "@/server/modules/grades/grades.types";
import { checkEligibility } from "./feedback.eligibility";

function row(final: MatrixRow["final"]): MatrixRow {
  return { studentId: "s1", firstName: "Aina", lastName: "Roca", grades: {}, final };
}

describe("checkEligibility", () => {
  it("is eligible with a complete final score and an email", () => {
    expect(checkEligibility(row({ raw: 7.4, rounded: 7 }), "aina@example.com")).toEqual({
      eligible: true,
    });
  });

  it("is not eligible with a complete final score but no email", () => {
    expect(checkEligibility(row({ raw: 7.4, rounded: 7 }), null)).toEqual({
      eligible: false,
      reason: "missing-email",
    });
  });

  it("is not eligible with an incomplete final score but an email", () => {
    expect(checkEligibility(row(null), "aina@example.com")).toEqual({
      eligible: false,
      reason: "missing-grades",
    });
  });

  it("reports missing-grades when both grades and email are missing", () => {
    expect(checkEligibility(row(null), null)).toEqual({
      eligible: false,
      reason: "missing-grades",
    });
  });
});
