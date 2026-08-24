import { pool } from "@/server/db/client";
import type { Study } from "./studies.types";

interface StudyRow {
  id: string;
  name: string;
  num_courses: number;
}

const STUDY_COLUMNS = "id, name, num_courses";

function toStudy(row: StudyRow): Study {
  return { id: row.id, name: row.name, numCourses: row.num_courses };
}

export async function listStudies(): Promise<Study[]> {
  const result = await pool.query<StudyRow>(`SELECT ${STUDY_COLUMNS} FROM studies ORDER BY name`);
  return result.rows.map(toStudy);
}

export async function findStudyById(id: string): Promise<Study | null> {
  const result = await pool.query<StudyRow>(`SELECT ${STUDY_COLUMNS} FROM studies WHERE id = $1`, [
    id,
  ]);
  const row = result.rows[0];
  return row ? toStudy(row) : null;
}

export async function findStudyByName(name: string): Promise<Study | null> {
  const result = await pool.query<StudyRow>(
    `SELECT ${STUDY_COLUMNS} FROM studies WHERE lower(name) = lower($1)`,
    [name],
  );
  const row = result.rows[0];
  return row ? toStudy(row) : null;
}

export interface StudyInput {
  name: string;
  numCourses: number;
}

export async function createStudy(input: StudyInput): Promise<Study> {
  const result = await pool.query<StudyRow>(
    `INSERT INTO studies (name, num_courses) VALUES ($1, $2) RETURNING ${STUDY_COLUMNS}`,
    [input.name, input.numCourses],
  );
  return toStudy(result.rows[0]);
}

export async function updateStudy(id: string, input: StudyInput): Promise<Study | null> {
  const result = await pool.query<StudyRow>(
    `UPDATE studies SET name = $2, num_courses = $3 WHERE id = $1 RETURNING ${STUDY_COLUMNS}`,
    [id, input.name, input.numCourses],
  );
  const row = result.rows[0];
  return row ? toStudy(row) : null;
}

export async function deleteStudy(id: string): Promise<void> {
  await pool.query("DELETE FROM studies WHERE id = $1", [id]);
}

export async function isStudyAssignedToAnyGroup(studyId: string): Promise<boolean> {
  const result = await pool.query("SELECT 1 FROM groups WHERE study_id = $1 LIMIT 1", [studyId]);
  return (result.rowCount ?? 0) > 0;
}
