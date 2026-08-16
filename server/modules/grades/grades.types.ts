import type { FinalScore } from "./grades.calc";

/** A group's competency column in the matrix (id, name, weight). */
export interface MatrixColumn {
  groupCompetencyId: string;
  name: string;
  weight: number;
}

/** One student row of the evaluation matrix. */
export interface MatrixRow {
  studentId: string;
  firstName: string;
  lastName: string;
  /** Grades keyed by `groupCompetencyId` (0–10, one decimal). */
  grades: Record<string, number>;
  /** Derived final score, or null when the student is not fully graded. */
  final: FinalScore | null;
}

export interface EvaluationMatrix {
  columns: MatrixColumn[];
  rows: MatrixRow[];
  /** Number of students whose evaluation is complete. */
  completeCount: number;
  /** Total number of students. */
  totalCount: number;
}
