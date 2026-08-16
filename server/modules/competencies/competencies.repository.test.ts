import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  createCompetency,
  deleteCompetency,
  getGroupCompetencies,
  isAssignedToAnyGroup,
  replaceGroupCompetencies,
} from "./competencies.repository";

const TUTOR_EMAIL = "competencies-repo-test-tutor@insbaixcamp.cat";

let tutorId: string;
let groupId: string;

beforeAll(async () => {
  const tutor = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
     VALUES ($1, 'Test', 'Tutor', 'google', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [TUTOR_EMAIL],
  );
  tutorId = tutor.rows[0].id;

  const group = await pool.query<{ id: string }>(
    "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Comp Base', 'COMP-BASE', NULL, $1) RETURNING id",
    [tutorId],
  );
  groupId = group.rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM group_competencies WHERE group_id = $1", [groupId]);
  await pool.query("DELETE FROM groups WHERE id = $1", [groupId]);
  await pool.query("DELETE FROM competencies WHERE name LIKE 'ZZ Test %'");
  await pool.query("DELETE FROM users WHERE email = $1", [TUTOR_EMAIL]);
  await pool.end();
});

describe("competencies.repository", () => {
  it("replaces a group's competency set atomically and reads it back", async () => {
    const a = await createCompetency({ name: "ZZ Test A", description: null });
    const b = await createCompetency({ name: "ZZ Test B", description: "desc" });

    await replaceGroupCompetencies(groupId, [
      { competencyId: a.id, weight: 70 },
      { competencyId: b.id, weight: 30 },
    ]);

    let set = await getGroupCompetencies(groupId);
    expect(set).toHaveLength(2);
    expect(set.reduce((s, c) => s + c.weight, 0)).toBe(100);

    // Replace with a different balanced set (drop b, add nothing) -> single 100.
    await replaceGroupCompetencies(groupId, [{ competencyId: a.id, weight: 100 }]);
    set = await getGroupCompetencies(groupId);
    expect(set).toHaveLength(1);
    expect(set[0].weight).toBe(100);

    // Assigned competency cannot be deleted while still referenced.
    expect(await isAssignedToAnyGroup(a.id)).toBe(true);

    // Clear the set, then both become unassigned and deletable.
    await replaceGroupCompetencies(groupId, []);
    expect(await getGroupCompetencies(groupId)).toHaveLength(0);
    expect(await isAssignedToAnyGroup(a.id)).toBe(false);

    await deleteCompetency(a.id);
    await deleteCompetency(b.id);
  });

  it("deleting a group cascade-removes its competency assignments", async () => {
    const c = await createCompetency({ name: "ZZ Test C", description: null });
    const temp = await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Comp Cascade', 'COMP-CASCADE', NULL, $1) RETURNING id",
      [tutorId],
    );
    const tempGroupId = temp.rows[0].id;

    await replaceGroupCompetencies(tempGroupId, [{ competencyId: c.id, weight: 100 }]);
    await pool.query("DELETE FROM groups WHERE id = $1", [tempGroupId]);

    const rows = await pool.query("SELECT 1 FROM group_competencies WHERE group_id = $1", [
      tempGroupId,
    ]);
    expect(rows.rowCount).toBe(0);
    // Competency itself remains and is now unassigned.
    expect(await isAssignedToAnyGroup(c.id)).toBe(false);
    await deleteCompetency(c.id);
  });
});

describe("competencies.repository — saving weights preserves grades", () => {
  let compA: string;
  let compB: string;
  let studentId: string;

  async function gcId(competencyId: string): Promise<string> {
    const result = await pool.query<{ id: string }>(
      "SELECT id FROM group_competencies WHERE group_id = $1 AND competency_id = $2",
      [groupId, competencyId],
    );
    return result.rows[0].id;
  }

  async function gradeCount(): Promise<number> {
    const result = await pool.query(
      `SELECT 1 FROM grades g JOIN group_competencies gc ON gc.id = g.group_competency_id
       WHERE gc.group_id = $1`,
      [groupId],
    );
    return result.rowCount ?? 0;
  }

  async function gradeFor(competencyId: string): Promise<number | null> {
    const result = await pool.query<{ grade: string }>(
      `SELECT g.grade FROM grades g
       JOIN group_competencies gc ON gc.id = g.group_competency_id
       WHERE gc.group_id = $1 AND gc.competency_id = $2 AND g.student_id = $3`,
      [groupId, competencyId, studentId],
    );
    return result.rowCount ? Number(result.rows[0].grade) : null;
  }

  beforeAll(async () => {
    compA = (await createCompetency({ name: "ZZ Test GP-A", description: null })).id;
    compB = (await createCompetency({ name: "ZZ Test GP-B", description: null })).id;
    studentId = (
      await pool.query<{ id: string }>(
        "INSERT INTO students (group_id, first_name, last_name) VALUES ($1, 'GP', 'Alumne') RETURNING id",
        [groupId],
      )
    ).rows[0].id;

    // Start at 60/40 with a grade on each competency.
    await replaceGroupCompetencies(groupId, [
      { competencyId: compA, weight: 60 },
      { competencyId: compB, weight: 40 },
    ]);
    await pool.query("INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 7)", [
      studentId,
      await gcId(compA),
    ]);
    await pool.query("INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 5)", [
      studentId,
      await gcId(compB),
    ]);
  });

  it("re-weighting 60/40 → 30/70 preserves all grades", async () => {
    const gcABefore = await gcId(compA);
    const gcBBefore = await gcId(compB);

    await replaceGroupCompetencies(groupId, [
      { competencyId: compA, weight: 30 },
      { competencyId: compB, weight: 70 },
    ]);

    // Row ids are unchanged (update-in-place), so grades survive.
    expect(await gcId(compA)).toBe(gcABefore);
    expect(await gcId(compB)).toBe(gcBBefore);
    expect(await gradeCount()).toBe(2);
    expect(await gradeFor(compA)).toBe(7);
    expect(await gradeFor(compB)).toBe(5);
  });

  it("removing a competency keeps the others' grades and drops only its own", async () => {
    await replaceGroupCompetencies(groupId, [{ competencyId: compA, weight: 100 }]);

    expect(await gradeFor(compA)).toBe(7); // kept
    expect(await gradeCount()).toBe(1); // compB's grade gone
  });

  it("adding a competency preserves existing grades", async () => {
    const gcABefore = await gcId(compA);

    await replaceGroupCompetencies(groupId, [
      { competencyId: compA, weight: 50 },
      { competencyId: compB, weight: 50 }, // re-added, no grade
    ]);

    expect(await gcId(compA)).toBe(gcABefore); // A kept its row + grade
    expect(await gradeFor(compA)).toBe(7);
    expect(await gradeCount()).toBe(1); // only A has a grade
  });
});
