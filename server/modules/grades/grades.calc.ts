// Pure, DB-free grading calculation. This is core domain logic and is unit
// tested exhaustively (rounding, all-graded gating, group average).

/**
 * Rounds a non-negative number to the nearest integer, half **up**
 * (7.4 → 7, 7.5 → 8, 2.5 → 3). Grades are 0–10 so the input is non-negative;
 * `Math.round` already rounds .5 up for non-negative values, but we implement
 * it explicitly to be unambiguous and independent of the platform.
 */
export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5);
}

export interface CompetencyWeight {
  groupCompetencyId: string;
  weight: number; // integer 1–100; the group's weights sum to 100
}

export interface FinalScore {
  /** Precise weighted average on the 0–10 scale. */
  raw: number;
  /** `raw` rounded to an integer half-up (for display). */
  rounded: number;
}

/**
 * Computes a student's final score over the group's assigned competencies.
 * Returns `null` when the group has no competencies, or when **any** assigned
 * competency is ungraded (no partial averages). `gradesByCompetency` maps a
 * `groupCompetencyId` to its grade (0–10, one decimal).
 *
 * final = Σ(grade_i × weight_i) / 100 (weights sum to 100).
 */
export function finalScore(
  competencies: CompetencyWeight[],
  gradesByCompetency: Map<string, number>,
): FinalScore | null {
  if (competencies.length === 0) return null;

  let weighted = 0;
  for (const competency of competencies) {
    const grade = gradesByCompetency.get(competency.groupCompetencyId);
    if (grade === undefined) return null; // incomplete → no final score
    weighted += grade * competency.weight;
  }

  const raw = weighted / 100;
  return { raw, rounded: roundHalfUp(raw) };
}

/**
 * The group average: the mean of the **rounded** final scores of the students
 * whose evaluation is complete, itself rounded half-up. Returns `null` when no
 * student has a complete evaluation (rendered as "—", nothing invented).
 */
export function groupAverage(finals: (FinalScore | null)[]): number | null {
  const complete = finals.filter((f): f is FinalScore => f !== null);
  if (complete.length === 0) return null;

  const sum = complete.reduce((total, f) => total + f.rounded, 0);
  return roundHalfUp(sum / complete.length);
}
