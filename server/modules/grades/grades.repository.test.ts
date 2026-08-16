import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  cellBelongsToGroup,
  clearGrade,
  groupHasGrades,
  listGrades,
  upsertGrade,
} from "./grades.repository";

const TUTOR_EMAIL = "grades-repo-test-tutor@insbaixcamp.cat";

let tutorId: string;
let groupId: string;
let otherGroupId: string;
let studentId: string;
let otherStudentId: string;
let groupCompetencyId: string;
let competencyId: string;

beforeAll(async () => {
  const tutor = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
     VALUES ($1, 'Test', 'Tutor', 'google', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING id`,
    [TUTOR_EMAIL],
  );
  tutorId = tutor.rows[0].id;

  groupId = (
    await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Grades Base', 'GR-BASE', $1) RETURNING id",
      [tutorId],
    )
  ).rows[0].id;
  otherGroupId = (
    await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Grades Other', 'GR-OTHER', $1) RETURNING id",
      [tutorId],
    )
  ).rows[0].id;

  studentId = (
    await pool.query<{ id: string }>(
      "INSERT INTO students (group_id, first_name, last_name) VALUES ($1, 'Aina', 'Roca') RETURNING id",
      [groupId],
    )
  ).rows[0].id;
  otherStudentId = (
    await pool.query<{ id: string }>(
      "INSERT INTO students (group_id, first_name, last_name) VALUES ($1, 'Bru', 'Sala') RETURNING id",
      [otherGroupId],
    )
  ).rows[0].id;

  competencyId = (
    await pool.query<{ id: string }>(
      "INSERT INTO competencies (name) VALUES ('ZZ Grades Comp') RETURNING id",
    )
  ).rows[0].id;
  groupCompetencyId = (
    await pool.query<{ id: string }>(
      "INSERT INTO group_competencies (group_id, competency_id, weight) VALUES ($1, $2, 100) RETURNING id",
      [groupId, competencyId],
    )
  ).rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM groups WHERE id = ANY($1)", [[groupId, otherGroupId]]);
  await pool.query("DELETE FROM competencies WHERE id = $1", [competencyId]);
  await pool.query("DELETE FROM users WHERE email = $1", [TUTOR_EMAIL]);
  await pool.end();
});

describe("grades.repository", () => {
  it("upserts, reads (numeric as number), and clears a grade", async () => {
    await upsertGrade(studentId, groupCompetencyId, 7.5);
    let grades = await listGrades(groupId);
    expect(grades).toHaveLength(1);
    expect(grades[0].grade).toBe(7.5);
    expect(typeof grades[0].grade).toBe("number");

    // Upsert again overwrites (unique constraint) rather than duplicating.
    await upsertGrade(studentId, groupCompetencyId, 9);
    grades = await listGrades(groupId);
    expect(grades).toHaveLength(1);
    expect(grades[0].grade).toBe(9);

    expect(await groupHasGrades(groupId)).toBe(true);

    await clearGrade(studentId, groupCompetencyId);
    expect(await listGrades(groupId)).toHaveLength(0);
    expect(await groupHasGrades(groupId)).toBe(false);
  });

  it("scopes a cell to its group", async () => {
    expect(await cellBelongsToGroup(groupId, studentId, groupCompetencyId)).toBe(true);
    // A student from another group is not part of this group's cell.
    expect(await cellBelongsToGroup(groupId, otherStudentId, groupCompetencyId)).toBe(false);
    // The assignment does not belong to the other group.
    expect(await cellBelongsToGroup(otherGroupId, studentId, groupCompetencyId)).toBe(false);
  });

  it("cascade-removes grades when the competency assignment is removed", async () => {
    await upsertGrade(studentId, groupCompetencyId, 5);
    await pool.query("DELETE FROM group_competencies WHERE id = $1", [groupCompetencyId]);
    const remaining = await pool.query("SELECT 1 FROM grades WHERE student_id = $1", [studentId]);
    expect(remaining.rowCount).toBe(0);
  });
});
