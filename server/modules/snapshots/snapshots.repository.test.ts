import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  createForToday,
  deleteSnapshotRow,
  getSnapshot,
  listDates,
  restore,
  snapshotBelongsToGroup,
  snapshotCompetencyIds,
} from "./snapshots.repository";

const TUTOR_EMAIL = "snapshots-repo-test-tutor@insbaixcamp.cat";

let tutorId: string;
let groupId: string;
let otherGroupId: string;
let studentId: string;
let competencyId: string;
let groupCompetencyId: string;

async function setGrade(grade: number): Promise<void> {
  await pool.query(
    `INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, $3)
     ON CONFLICT (student_id, group_competency_id) DO UPDATE SET grade = EXCLUDED.grade`,
    [studentId, groupCompetencyId, grade],
  );
}

beforeAll(async () => {
  tutorId = (
    await pool.query<{ id: string }>(
      `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
       VALUES ($1, 'Test', 'Tutor', 'google', false)
       ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING id`,
      [TUTOR_EMAIL],
    )
  ).rows[0].id;

  groupId = (
    await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Snap Base', 'SNAP-BASE', $1) RETURNING id",
      [tutorId],
    )
  ).rows[0].id;
  otherGroupId = (
    await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Snap Other', 'SNAP-OTHER', $1) RETURNING id",
      [tutorId],
    )
  ).rows[0].id;

  studentId = (
    await pool.query<{ id: string }>(
      "INSERT INTO students (group_id, first_name, last_name) VALUES ($1, 'Aina', 'Roca') RETURNING id",
      [groupId],
    )
  ).rows[0].id;

  competencyId = (
    await pool.query<{ id: string }>(
      "INSERT INTO competencies (name) VALUES ('ZZ Snap Comp') RETURNING id",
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

describe("snapshots.repository", () => {
  it("freezes current grades, overwrites same day, and reads back", async () => {
    await setGrade(7.5);
    const snap = await createForToday(groupId);

    const view = await getSnapshot(groupId, snap.id);
    expect(view?.columns).toHaveLength(1);
    expect(view?.grades[0].grade).toBe(7.5);
    expect(view?.grades[0].competency_name).toBe("ZZ Snap Comp");
    expect(await snapshotCompetencyIds(snap.id)).toEqual([competencyId]);

    // Same day again overwrites (still one snapshot, new frozen grade).
    await setGrade(9);
    const snap2 = await createForToday(groupId);
    expect(snap2.id).toBe(snap.id);
    expect(await listDates(groupId)).toHaveLength(1);
    const view2 = await getSnapshot(groupId, snap.id);
    expect(view2?.grades[0].grade).toBe(9);
  });

  it("scopes a snapshot to its group", async () => {
    const snap = await createForToday(groupId);
    expect(await snapshotBelongsToGroup(groupId, snap.id)).toBe(true);
    expect(await snapshotBelongsToGroup(otherGroupId, snap.id)).toBe(false);
    expect(await getSnapshot(otherGroupId, snap.id)).toBeNull();
  });

  it("restores both grades and weights to match the snapshot", async () => {
    // Add a second competency so weights can differ between competencies.
    const comp2 = (
      await pool.query<{ id: string }>(
        "INSERT INTO competencies (name) VALUES ('ZZ Snap Comp 2') RETURNING id",
      )
    ).rows[0].id;
    const gc2 = (
      await pool.query<{ id: string }>(
        "INSERT INTO group_competencies (group_id, competency_id, weight) VALUES ($1, $2, 40) RETURNING id",
        [groupId, comp2],
      )
    ).rows[0].id;
    // Snapshot state: weights 60/40, grades 5 and 8.
    await pool.query("UPDATE group_competencies SET weight = 60 WHERE id = $1", [groupCompetencyId]);
    await setGrade(5);
    await pool.query(
      `INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 8)
       ON CONFLICT (student_id, group_competency_id) DO UPDATE SET grade = EXCLUDED.grade`,
      [studentId, gc2],
    );
    const snap = await createForToday(groupId);

    // Diverge: weights 30/70, grades 10 and 1.
    await pool.query("UPDATE group_competencies SET weight = 30 WHERE id = $1", [groupCompetencyId]);
    await pool.query("UPDATE group_competencies SET weight = 70 WHERE id = $1", [gc2]);
    await setGrade(10);
    await pool.query("UPDATE grades SET grade = 1 WHERE student_id = $1 AND group_competency_id = $2", [
      studentId,
      gc2,
    ]);

    await restore(groupId, snap.id);

    const grades = await pool.query<{ group_competency_id: string; grade: string }>(
      "SELECT group_competency_id, grade FROM grades WHERE student_id = $1",
      [studentId],
    );
    const byGc = Object.fromEntries(grades.rows.map((r) => [r.group_competency_id, Number(r.grade)]));
    expect(byGc[groupCompetencyId]).toBe(5);
    expect(byGc[gc2]).toBe(8);

    const weights = await pool.query<{ id: string; weight: number }>(
      "SELECT id, weight FROM group_competencies WHERE group_id = $1",
      [groupId],
    );
    const wByGc = Object.fromEntries(weights.rows.map((r) => [r.id, r.weight]));
    expect(wByGc[groupCompetencyId]).toBe(60);
    expect(wByGc[gc2]).toBe(40);

    // Cleanup the second competency (unassign first so the catalog row is deletable).
    await pool.query("DELETE FROM group_competencies WHERE id = $1", [gc2]);
    await pool.query("DELETE FROM competencies WHERE id = $1", [comp2]);
  });

  it("deletes a snapshot scoped to its group, cascading its grade rows", async () => {
    await setGrade(6);
    const snap = await createForToday(groupId);

    // Wrong group: deletes nothing, snapshot survives.
    expect(await deleteSnapshotRow(otherGroupId, snap.id)).toBe(false);
    expect(await snapshotBelongsToGroup(groupId, snap.id)).toBe(true);

    // Nonexistent id: deletes nothing.
    expect(await deleteSnapshotRow(groupId, "00000000-0000-0000-0000-000000000000")).toBe(false);

    // Correct group: deletes it, and its snapshot_grades rows cascade.
    expect(await deleteSnapshotRow(groupId, snap.id)).toBe(true);
    expect(await getSnapshot(groupId, snap.id)).toBeNull();
    const gradeRows = await pool.query("SELECT 1 FROM snapshot_grades WHERE snapshot_id = $1", [
      snap.id,
    ]);
    expect(gradeRows.rowCount).toBe(0);
  });

  it("cascade-removes snapshots when the group is deleted", async () => {
    const temp = await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Snap Cascade', 'SNAP-CASCADE', $1) RETURNING id",
      [tutorId],
    );
    const tempGroupId = temp.rows[0].id;
    const snap = await createForToday(tempGroupId); // no grades → empty snapshot

    await pool.query("DELETE FROM groups WHERE id = $1", [tempGroupId]);
    const rows = await pool.query("SELECT 1 FROM group_snapshots WHERE id = $1", [snap.id]);
    expect(rows.rowCount).toBe(0);
  });
});
