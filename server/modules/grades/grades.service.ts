import { NotFoundError } from "@/server/shared/errors";
import { finalScore, type CompetencyWeight } from "./grades.calc";
import {
  cellBelongsToGroup,
  clearGrade as clearGradeRow,
  groupHasGrades as groupHasGradesRow,
  listColumns,
  listGrades,
  listStudents,
  upsertGrade,
} from "./grades.repository";
import { gradeCellSchema, type GradeCellInput } from "./grades.schema";
import type { EvaluationMatrix, MatrixColumn, MatrixRow } from "./grades.types";

const NOT_FOUND_MESSAGE = "No s'ha trobat la nota per aquest alumne i capacitat.";

export async function getMatrix(groupId: string): Promise<EvaluationMatrix> {
  const [students, columnRows, gradeRows] = await Promise.all([
    listStudents(groupId),
    listColumns(groupId),
    listGrades(groupId),
  ]);

  const columns: MatrixColumn[] = columnRows.map((c) => ({
    groupCompetencyId: c.group_competency_id,
    name: c.name,
    weight: c.weight,
  }));
  const weights: CompetencyWeight[] = columns.map((c) => ({
    groupCompetencyId: c.groupCompetencyId,
    weight: c.weight,
  }));

  // Group grades by student for O(1) lookups.
  const gradesByStudent = new Map<string, Map<string, number>>();
  for (const g of gradeRows) {
    let map = gradesByStudent.get(g.student_id);
    if (!map) {
      map = new Map();
      gradesByStudent.set(g.student_id, map);
    }
    map.set(g.group_competency_id, g.grade);
  }

  const rows: MatrixRow[] = students.map((s) => {
    const gradeMap = gradesByStudent.get(s.id) ?? new Map<string, number>();
    return {
      studentId: s.id,
      firstName: s.first_name,
      lastName: s.last_name,
      grades: Object.fromEntries(gradeMap),
      final: finalScore(weights, gradeMap),
    };
  });

  const completeCount = rows.filter((r) => r.final !== null).length;

  return { columns, rows, completeCount, totalCount: rows.length };
}

/**
 * Sets or clears one grade cell. Validates the scale and that both the student
 * and the competency assignment belong to `groupId` (else NotFound), keeping the
 * operation isolated to the group in the request.
 */
export async function saveGradeCell(groupId: string, input: GradeCellInput): Promise<void> {
  const parsed = gradeCellSchema.parse(input);

  const belongs = await cellBelongsToGroup(
    groupId,
    parsed.studentId,
    parsed.groupCompetencyId,
  );
  if (!belongs) throw new NotFoundError(NOT_FOUND_MESSAGE);

  if (parsed.grade === null) {
    await clearGradeRow(parsed.studentId, parsed.groupCompetencyId);
  } else {
    await upsertGrade(parsed.studentId, parsed.groupCompetencyId, parsed.grade);
  }
}

export async function groupHasGrades(groupId: string): Promise<boolean> {
  return groupHasGradesRow(groupId);
}
