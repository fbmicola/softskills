import { pool } from "@/server/db/client";

export interface StudentRow {
  id: string;
  first_name: string;
  last_name: string;
}

export interface CompetencyColumnRow {
  group_competency_id: string;
  name: string;
  weight: number;
}

export interface GradeRow {
  student_id: string;
  group_competency_id: string;
  grade: number;
}

/** The group's students, ordered for the matrix rows. */
export async function listStudents(groupId: string): Promise<StudentRow[]> {
  const result = await pool.query<StudentRow>(
    `SELECT id, first_name, last_name
     FROM students WHERE group_id = $1
     ORDER BY last_name, first_name`,
    [groupId],
  );
  return result.rows;
}

/** The group's assigned competencies (matrix columns) with their weights. */
export async function listColumns(groupId: string): Promise<CompetencyColumnRow[]> {
  const result = await pool.query<{ group_competency_id: string; name: string; weight: number }>(
    `SELECT gc.id AS group_competency_id, c.name, gc.weight
     FROM group_competencies gc
     JOIN competencies c ON c.id = gc.competency_id
     WHERE gc.group_id = $1
     ORDER BY c.name`,
    [groupId],
  );
  return result.rows;
}

/** All grades for the group, joined through group_competencies (numeric → number). */
export async function listGrades(groupId: string): Promise<GradeRow[]> {
  const result = await pool.query<{ student_id: string; group_competency_id: string; grade: string }>(
    `SELECT g.student_id, g.group_competency_id, g.grade
     FROM grades g
     JOIN group_competencies gc ON gc.id = g.group_competency_id
     WHERE gc.group_id = $1`,
    [groupId],
  );
  return result.rows.map((row) => ({
    student_id: row.student_id,
    group_competency_id: row.group_competency_id,
    grade: Number(row.grade),
  }));
}

/**
 * True when the student and the group_competency both belong to `groupId`
 * (the student's group and the assignment's group). Used to scope every write.
 */
export async function cellBelongsToGroup(
  groupId: string,
  studentId: string,
  groupCompetencyId: string,
): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1
     FROM students s, group_competencies gc
     WHERE s.id = $2 AND s.group_id = $1
       AND gc.id = $3 AND gc.group_id = $1`,
    [groupId, studentId, groupCompetencyId],
  );
  return (result.rowCount ?? 0) > 0;
}

export async function upsertGrade(
  studentId: string,
  groupCompetencyId: string,
  grade: number,
): Promise<void> {
  await pool.query(
    `INSERT INTO grades (student_id, group_competency_id, grade)
     VALUES ($1, $2, $3)
     ON CONFLICT (student_id, group_competency_id)
     DO UPDATE SET grade = EXCLUDED.grade`,
    [studentId, groupCompetencyId, grade],
  );
}

export async function clearGrade(studentId: string, groupCompetencyId: string): Promise<void> {
  await pool.query(
    "DELETE FROM grades WHERE student_id = $1 AND group_competency_id = $2",
    [studentId, groupCompetencyId],
  );
}

export async function groupHasGrades(groupId: string): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1
     FROM grades g
     JOIN group_competencies gc ON gc.id = g.group_competency_id
     WHERE gc.group_id = $1
     LIMIT 1`,
    [groupId],
  );
  return (result.rowCount ?? 0) > 0;
}
