import { pool } from "@/server/db/client";
import type { SnapshotSummary } from "./snapshots.types";

/**
 * Creates (or overwrites) today's snapshot for the group, freezing the group's
 * current grades. One per (group, date): re-saving today replaces the day's
 * snapshot. Transactional. Returns the snapshot summary.
 */
export async function createForToday(groupId: string): Promise<SnapshotSummary> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const snap = await client.query<{ id: string; snapshot_date: string }>(
      `INSERT INTO group_snapshots (group_id, snapshot_date)
       VALUES ($1, CURRENT_DATE)
       ON CONFLICT (group_id, snapshot_date)
       DO UPDATE SET created_at = now()
       RETURNING id, to_char(snapshot_date, 'YYYY-MM-DD') AS snapshot_date`,
      [groupId],
    );
    const snapshot = snap.rows[0];

    // Overwrite: clear any existing frozen rows, then freeze current grades.
    await client.query("DELETE FROM snapshot_grades WHERE snapshot_id = $1", [snapshot.id]);
    await client.query(
      `INSERT INTO snapshot_grades
         (snapshot_id, student_id, competency_id, competency_name, weight, grade)
       SELECT $1, g.student_id, gc.competency_id, c.name, gc.weight, g.grade
       FROM grades g
       JOIN group_competencies gc ON gc.id = g.group_competency_id
       JOIN competencies c ON c.id = gc.competency_id
       WHERE gc.group_id = $2`,
      [snapshot.id, groupId],
    );

    await client.query("COMMIT");
    return { id: snapshot.id, date: snapshot.snapshot_date };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function listDates(groupId: string): Promise<SnapshotSummary[]> {
  const result = await pool.query<{ id: string; snapshot_date: string }>(
    `SELECT id, to_char(snapshot_date, 'YYYY-MM-DD') AS snapshot_date
     FROM group_snapshots WHERE group_id = $1
     ORDER BY snapshot_date DESC`,
    [groupId],
  );
  return result.rows.map((row) => ({ id: row.id, date: row.snapshot_date }));
}

export interface SnapshotColumnRow {
  competency_id: string | null;
  competency_name: string;
  weight: number;
}

export interface SnapshotGradeRow {
  student_id: string;
  first_name: string;
  last_name: string;
  competency_name: string;
  grade: number;
}

/** Returns the snapshot's date, columns, and grade rows, or null if it is not this group's. */
export async function getSnapshot(
  groupId: string,
  snapshotId: string,
): Promise<
  | { date: string; columns: SnapshotColumnRow[]; grades: SnapshotGradeRow[] }
  | null
> {
  const head = await pool.query<{ snapshot_date: string }>(
    `SELECT to_char(snapshot_date, 'YYYY-MM-DD') AS snapshot_date
     FROM group_snapshots WHERE id = $1 AND group_id = $2`,
    [snapshotId, groupId],
  );
  if (head.rowCount === 0) return null;

  const columns = await pool.query<SnapshotColumnRow>(
    `SELECT DISTINCT competency_id, competency_name, weight
     FROM snapshot_grades WHERE snapshot_id = $1
     ORDER BY competency_name`,
    [snapshotId],
  );

  const grades = await pool.query<{
    student_id: string;
    first_name: string;
    last_name: string;
    competency_name: string;
    grade: string;
  }>(
    `SELECT sg.student_id, s.first_name, s.last_name, sg.competency_name, sg.grade
     FROM snapshot_grades sg
     JOIN students s ON s.id = sg.student_id
     WHERE sg.snapshot_id = $1
     ORDER BY s.last_name, s.first_name`,
    [snapshotId],
  );

  return {
    date: head.rows[0].snapshot_date,
    columns: columns.rows,
    grades: grades.rows.map((row) => ({
      student_id: row.student_id,
      first_name: row.first_name,
      last_name: row.last_name,
      competency_name: row.competency_name,
      grade: Number(row.grade),
    })),
  };
}

/** The competency ids of the snapshot (null when a competency was deleted). */
export async function snapshotCompetencyIds(snapshotId: string): Promise<(string | null)[]> {
  const result = await pool.query<{ competency_id: string | null }>(
    "SELECT DISTINCT competency_id FROM snapshot_grades WHERE snapshot_id = $1",
    [snapshotId],
  );
  return result.rows.map((row) => row.competency_id);
}

export async function currentCompetencyIds(groupId: string): Promise<string[]> {
  const result = await pool.query<{ competency_id: string }>(
    "SELECT competency_id FROM group_competencies WHERE group_id = $1",
    [groupId],
  );
  return result.rows.map((row) => row.competency_id);
}

export async function snapshotBelongsToGroup(
  groupId: string,
  snapshotId: string,
): Promise<boolean> {
  const result = await pool.query(
    "SELECT 1 FROM group_snapshots WHERE id = $1 AND group_id = $2",
    [snapshotId, groupId],
  );
  return (result.rowCount ?? 0) > 0;
}

/**
 * Deletes a snapshot, scoped to the group. Its `snapshot_grades` rows cascade
 * via the table's `ON DELETE CASCADE`. Returns whether a row was deleted (a
 * snapshot under a different group, or a nonexistent id, deletes nothing).
 */
export async function deleteSnapshotRow(groupId: string, snapshotId: string): Promise<boolean> {
  const result = await pool.query(
    "DELETE FROM group_snapshots WHERE id = $1 AND group_id = $2",
    [snapshotId, groupId],
  );
  return (result.rowCount ?? 0) > 0;
}

/**
 * Restores the snapshot into the group's current evaluation: within a
 * transaction, set the group's competency weights to the snapshot's stored
 * weights, then overwrite the group's current grades with the snapshot's,
 * mapping each frozen row's competency_id to the group's current
 * group_competencies id. Assumes the caller has verified matching (so every
 * current competency is present in the snapshot with a stored weight).
 */
export async function restore(groupId: string, snapshotId: string): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Restore weights (one stored weight per competency in the snapshot).
    await client.query(
      `UPDATE group_competencies gc
       SET weight = sub.weight
       FROM (
         SELECT DISTINCT competency_id, weight
         FROM snapshot_grades WHERE snapshot_id = $2
       ) sub
       WHERE gc.group_id = $1 AND gc.competency_id = sub.competency_id`,
      [groupId, snapshotId],
    );

    await client.query(
      `DELETE FROM grades g
       USING group_competencies gc
       WHERE g.group_competency_id = gc.id AND gc.group_id = $1`,
      [groupId],
    );

    await client.query(
      `INSERT INTO grades (student_id, group_competency_id, grade)
       SELECT sg.student_id, gc.id, sg.grade
       FROM snapshot_grades sg
       JOIN group_competencies gc
         ON gc.competency_id = sg.competency_id AND gc.group_id = $1
       WHERE sg.snapshot_id = $2`,
      [groupId, snapshotId],
    );

    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
