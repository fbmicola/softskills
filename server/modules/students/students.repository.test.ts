import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  bulkRemove,
  clearPhoto,
  create,
  getInGroup,
  getPhoto,
  listByGroup,
  moveStudents,
  remove,
  setPhoto,
  setPromotes,
} from "./students.repository";

const TUTOR_EMAIL = "students-repo-test-tutor@insbaixcamp.cat";

let tutorId: string;
let groupId: string;
let otherGroupId: string;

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
    "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Students Base', 'STU-BASE', 'Aula 1', $1) RETURNING id",
    [tutorId],
  );
  groupId = group.rows[0].id;

  const other = await pool.query<{ id: string }>(
    "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Students Other', 'STU-OTHER', 'Aula 2', $1) RETURNING id",
    [tutorId],
  );
  otherGroupId = other.rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM groups WHERE id = ANY($1)", [[groupId, otherGroupId]]);
  await pool.query("DELETE FROM users WHERE email = $1", [TUTOR_EMAIL]);
  await pool.end();
});

const baseInput = {
  firstName: "Aina",
  lastName: "Roca",
  email: null,
  birthDate: null,
  locality: null,
  postalAddress: null,
  promotes: false,
};

describe("students.repository", () => {
  it("creates and lists students of a group", async () => {
    const created = await create(groupId, { ...baseInput, birthDate: "2010-05-01" });
    expect(created.groupId).toBe(groupId);
    expect(created.hasPhoto).toBe(false);
    expect(created.birthDate).toBe("2010-05-01");

    const list = await listByGroup(groupId);
    expect(list.some((s) => s.id === created.id)).toBe(true);

    await remove(groupId, created.id);
  });

  it("defaults promotes to false and toggles it per student", async () => {
    const created = await create(groupId, baseInput);
    expect(created.promotes).toBe(false);

    expect(await setPromotes(groupId, created.id, true)).toBe(true);
    expect((await getInGroup(groupId, created.id))?.promotes).toBe(true);

    expect(await setPromotes(otherGroupId, created.id, false)).toBe(false); // wrong group

    await remove(groupId, created.id);
  });

  it("allows two students in a group to share an email", async () => {
    const a = await create(groupId, { ...baseInput, email: "shared@example.com" });
    const b = await create(groupId, { ...baseInput, email: "shared@example.com" });
    expect(a.id).not.toBe(b.id);

    await remove(groupId, a.id);
    await remove(groupId, b.id);
  });

  it("isolates students to their group (getInGroup returns null for the wrong group)", async () => {
    const created = await create(groupId, baseInput);

    expect(await getInGroup(otherGroupId, created.id)).toBeNull();
    expect(await getInGroup(groupId, created.id)).not.toBeNull();

    await remove(groupId, created.id);
  });

  it("stores, reads, and clears a photo", async () => {
    const created = await create(groupId, baseInput);
    const bytes = Buffer.from([0xff, 0xd8, 0xff, 0x01, 0x02]);

    await setPhoto(groupId, created.id, { bytes, mime: "image/jpeg" });

    const photo = await getPhoto(groupId, created.id);
    expect(photo?.mime).toBe("image/jpeg");
    expect(photo?.bytes.equals(bytes)).toBe(true);
    expect((await getInGroup(groupId, created.id))?.hasPhoto).toBe(true);

    await clearPhoto(groupId, created.id);
    expect(await getPhoto(groupId, created.id)).toBeNull();
    expect((await getInGroup(groupId, created.id))?.hasPhoto).toBe(false);

    await remove(groupId, created.id);
  });

  it("cascade-deletes students when their group is deleted", async () => {
    const temp = await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, classroom, tutor_id) VALUES ('Cascade', 'STU-CASCADE', NULL, $1) RETURNING id",
      [tutorId],
    );
    const tempGroupId = temp.rows[0].id;
    const student = await create(tempGroupId, baseInput);

    await pool.query("DELETE FROM groups WHERE id = $1", [tempGroupId]);

    const orphan = await pool.query("SELECT 1 FROM students WHERE id = $1", [student.id]);
    expect(orphan.rowCount).toBe(0);
  });
});

describe("moveStudents", () => {
  let competencyId: string;
  let groupCompetencyId: string;

  beforeAll(async () => {
    const competency = await pool.query<{ id: string }>(
      `INSERT INTO competencies (name) VALUES ('Move Test Competency') RETURNING id`,
    );
    competencyId = competency.rows[0].id;

    const groupCompetency = await pool.query<{ id: string }>(
      `INSERT INTO group_competencies (group_id, competency_id, weight)
       VALUES ($1, $2, 100) RETURNING id`,
      [groupId, competencyId],
    );
    groupCompetencyId = groupCompetency.rows[0].id;
  });

  afterAll(async () => {
    await pool.query("DELETE FROM group_competencies WHERE id = $1", [groupCompetencyId]);
    await pool.query("DELETE FROM competencies WHERE id = $1", [competencyId]);
  });

  async function seedMovableStudent() {
    const student = await create(groupId, { ...baseInput, promotes: true });
    await pool.query("INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 8)", [
      student.id,
      groupCompetencyId,
    ]);

    const snapshot = await pool.query<{ id: string }>(
      `INSERT INTO group_snapshots (group_id, snapshot_date) VALUES ($1, CURRENT_DATE) RETURNING id`,
      [groupId],
    );
    await pool.query(
      `INSERT INTO snapshot_grades (snapshot_id, student_id, competency_id, competency_name, weight, grade)
       VALUES ($1, $2, $3, 'Move Test Competency', 100, 8)`,
      [snapshot.rows[0].id, student.id, competencyId],
    );

    return { student, snapshotId: snapshot.rows[0].id };
  }

  it("moves a student, resets promotes, and deletes its grades and origin-group snapshot rows", async () => {
    const { student, snapshotId } = await seedMovableStudent();

    const result = await moveStudents(groupId, [student.id], otherGroupId);
    expect(result).toEqual({ ok: true });

    const moved = await getInGroup(otherGroupId, student.id);
    expect(moved).not.toBeNull();
    expect(moved?.promotes).toBe(false);
    expect(await getInGroup(groupId, student.id)).toBeNull();

    const grades = await pool.query("SELECT 1 FROM grades WHERE student_id = $1", [student.id]);
    expect(grades.rowCount).toBe(0);

    const snapshotGrades = await pool.query(
      "SELECT 1 FROM snapshot_grades WHERE snapshot_id = $1 AND student_id = $2",
      [snapshotId, student.id],
    );
    expect(snapshotGrades.rowCount).toBe(0);

    await pool.query("DELETE FROM group_snapshots WHERE id = $1", [snapshotId]);
    await remove(otherGroupId, student.id);
  });

  it("leaves a different group's snapshot rows for the student untouched", async () => {
    const { student, snapshotId } = await seedMovableStudent();

    // A snapshot row tied to otherGroupId (not the origin group being moved from).
    const otherSnapshot = await pool.query<{ id: string }>(
      `INSERT INTO group_snapshots (group_id, snapshot_date) VALUES ($1, CURRENT_DATE - INTERVAL '1 day') RETURNING id`,
      [otherGroupId],
    );
    await pool.query(
      `INSERT INTO snapshot_grades (snapshot_id, student_id, competency_id, competency_name, weight, grade)
       VALUES ($1, $2, $3, 'Move Test Competency', 100, 6)`,
      [otherSnapshot.rows[0].id, student.id, competencyId],
    );

    await moveStudents(groupId, [student.id], otherGroupId);

    const untouched = await pool.query(
      "SELECT 1 FROM snapshot_grades WHERE snapshot_id = $1 AND student_id = $2",
      [otherSnapshot.rows[0].id, student.id],
    );
    expect(untouched.rowCount).toBe(1);

    await pool.query("DELETE FROM group_snapshots WHERE id = ANY($1)", [
      [snapshotId, otherSnapshot.rows[0].id],
    ]);
    await remove(otherGroupId, student.id);
  });

  it("rolls back entirely when a student does not belong to the origin group", async () => {
    const { student, snapshotId } = await seedMovableStudent();
    const outsider = await create(otherGroupId, baseInput);

    const result = await moveStudents(groupId, [student.id, outsider.id], otherGroupId);
    expect(result).toEqual({ ok: false, reason: "students-not-in-origin" });

    // Nothing moved: the valid student is still in the origin group with its grade intact.
    expect(await getInGroup(groupId, student.id)).not.toBeNull();
    const grades = await pool.query("SELECT 1 FROM grades WHERE student_id = $1", [student.id]);
    expect(grades.rowCount).toBe(1);

    await pool.query("DELETE FROM group_snapshots WHERE id = $1", [snapshotId]);
    await remove(groupId, student.id);
    await remove(otherGroupId, outsider.id);
  });

  it("rolls back entirely when the destination group does not exist", async () => {
    const { student, snapshotId } = await seedMovableStudent();
    const missingGroupId = "00000000-0000-0000-0000-000000000000";

    const result = await moveStudents(groupId, [student.id], missingGroupId);
    expect(result).toEqual({ ok: false, reason: "destination-not-found" });

    expect(await getInGroup(groupId, student.id)).not.toBeNull();
    const grades = await pool.query("SELECT 1 FROM grades WHERE student_id = $1", [student.id]);
    expect(grades.rowCount).toBe(1);

    await pool.query("DELETE FROM group_snapshots WHERE id = $1", [snapshotId]);
    await remove(groupId, student.id);
  });
});

describe("bulkRemove", () => {
  let competencyId: string;
  let groupCompetencyId: string;

  beforeAll(async () => {
    const competency = await pool.query<{ id: string }>(
      `INSERT INTO competencies (name) VALUES ('Bulk Delete Test Competency') RETURNING id`,
    );
    competencyId = competency.rows[0].id;

    const groupCompetency = await pool.query<{ id: string }>(
      `INSERT INTO group_competencies (group_id, competency_id, weight)
       VALUES ($1, $2, 100) RETURNING id`,
      [groupId, competencyId],
    );
    groupCompetencyId = groupCompetency.rows[0].id;
  });

  afterAll(async () => {
    await pool.query("DELETE FROM group_competencies WHERE id = $1", [groupCompetencyId]);
    await pool.query("DELETE FROM competencies WHERE id = $1", [competencyId]);
  });

  async function seedStudentWithData(dayOffset = 0) {
    const student = await create(groupId, baseInput);
    await pool.query("INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 7)", [
      student.id,
      groupCompetencyId,
    ]);

    const snapshot = await pool.query<{ id: string }>(
      `INSERT INTO group_snapshots (group_id, snapshot_date) VALUES ($1, CURRENT_DATE - $2::int) RETURNING id`,
      [groupId, dayOffset],
    );
    await pool.query(
      `INSERT INTO snapshot_grades (snapshot_id, student_id, competency_id, competency_name, weight, grade)
       VALUES ($1, $2, $3, 'Bulk Delete Test Competency', 100, 7)`,
      [snapshot.rows[0].id, student.id, competencyId],
    );

    return { student, snapshotId: snapshot.rows[0].id };
  }

  it("deletes every listed student and everything they own", async () => {
    const a = await seedStudentWithData(0);
    const b = await seedStudentWithData(1);

    const result = await bulkRemove(groupId, [a.student.id, b.student.id]);
    expect(result).toEqual({ ok: true });

    expect(await getInGroup(groupId, a.student.id)).toBeNull();
    expect(await getInGroup(groupId, b.student.id)).toBeNull();

    const grades = await pool.query("SELECT 1 FROM grades WHERE student_id = ANY($1)", [
      [a.student.id, b.student.id],
    ]);
    expect(grades.rowCount).toBe(0);

    const snapshotGrades = await pool.query(
      "SELECT 1 FROM snapshot_grades WHERE student_id = ANY($1)",
      [[a.student.id, b.student.id]],
    );
    expect(snapshotGrades.rowCount).toBe(0);

    await pool.query("DELETE FROM group_snapshots WHERE id = ANY($1)", [
      [a.snapshotId, b.snapshotId],
    ]);
  });

  it("rolls back entirely when a student does not belong to the group", async () => {
    const { student, snapshotId } = await seedStudentWithData();
    const outsider = await create(otherGroupId, baseInput);

    const result = await bulkRemove(groupId, [student.id, outsider.id]);
    expect(result).toEqual({ ok: false, reason: "students-not-in-group" });

    // Nothing deleted: both students (and the valid one's data) survive.
    expect(await getInGroup(groupId, student.id)).not.toBeNull();
    expect(await getInGroup(otherGroupId, outsider.id)).not.toBeNull();
    const grades = await pool.query("SELECT 1 FROM grades WHERE student_id = $1", [student.id]);
    expect(grades.rowCount).toBe(1);

    await pool.query("DELETE FROM group_snapshots WHERE id = $1", [snapshotId]);
    await remove(groupId, student.id);
    await remove(otherGroupId, outsider.id);
  });
});
