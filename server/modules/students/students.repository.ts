import { pool } from "@/server/db/client";
import type { Student, StudentPhoto } from "./students.types";

interface StudentRow {
  id: string;
  group_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  birth_date: string | null;
  locality: string | null;
  postal_address: string | null;
  has_photo: boolean;
  promotes: boolean;
}

// Never selects the photo bytes — only whether a photo exists — so list/get
// responses stay small. The bytes are read separately via getPhoto.
const STUDENT_COLUMNS = `
  id,
  group_id,
  first_name,
  last_name,
  email,
  to_char(birth_date, 'YYYY-MM-DD') AS birth_date,
  locality,
  postal_address,
  (photo IS NOT NULL) AS has_photo,
  promotes
`;

function toStudent(row: StudentRow): Student {
  return {
    id: row.id,
    groupId: row.group_id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    birthDate: row.birth_date,
    locality: row.locality,
    postalAddress: row.postal_address,
    hasPhoto: row.has_photo,
    promotes: row.promotes,
  };
}

export interface StudentInput {
  firstName: string;
  lastName: string;
  email: string | null;
  birthDate: string | null;
  locality: string | null;
  postalAddress: string | null;
  promotes: boolean;
}

export async function listByGroup(groupId: string): Promise<Student[]> {
  const result = await pool.query<StudentRow>(
    `SELECT ${STUDENT_COLUMNS} FROM students
     WHERE group_id = $1
     ORDER BY last_name, first_name`,
    [groupId],
  );

  return result.rows.map(toStudent);
}

export async function getInGroup(groupId: string, studentId: string): Promise<Student | null> {
  const result = await pool.query<StudentRow>(
    `SELECT ${STUDENT_COLUMNS} FROM students WHERE id = $1 AND group_id = $2`,
    [studentId, groupId],
  );

  const row = result.rows[0];
  return row ? toStudent(row) : null;
}

export async function create(groupId: string, input: StudentInput): Promise<Student> {
  const result = await pool.query<StudentRow>(
    `INSERT INTO students
       (group_id, first_name, last_name, email, birth_date, locality, postal_address, promotes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING ${STUDENT_COLUMNS}`,
    [
      groupId,
      input.firstName,
      input.lastName,
      input.email,
      input.birthDate,
      input.locality,
      input.postalAddress,
      input.promotes,
    ],
  );

  return toStudent(result.rows[0]);
}

export async function update(
  groupId: string,
  studentId: string,
  input: StudentInput,
): Promise<Student | null> {
  const result = await pool.query<StudentRow>(
    `UPDATE students
     SET first_name = $3,
         last_name = $4,
         email = $5,
         birth_date = $6,
         locality = $7,
         postal_address = $8,
         promotes = $9
     WHERE id = $1 AND group_id = $2
     RETURNING ${STUDENT_COLUMNS}`,
    [
      studentId,
      groupId,
      input.firstName,
      input.lastName,
      input.email,
      input.birthDate,
      input.locality,
      input.postalAddress,
      input.promotes,
    ],
  );

  const row = result.rows[0];
  return row ? toStudent(row) : null;
}

export async function remove(groupId: string, studentId: string): Promise<boolean> {
  const result = await pool.query("DELETE FROM students WHERE id = $1 AND group_id = $2", [
    studentId,
    groupId,
  ]);

  return (result.rowCount ?? 0) > 0;
}

export async function setPromotes(
  groupId: string,
  studentId: string,
  promotes: boolean,
): Promise<boolean> {
  const result = await pool.query(
    "UPDATE students SET promotes = $3 WHERE id = $1 AND group_id = $2",
    [studentId, groupId, promotes],
  );

  return (result.rowCount ?? 0) > 0;
}

export type BulkRemoveResult = { ok: true } | { ok: false; reason: "students-not-in-group" };

/**
 * Hard-deletes the given students, scoped to `groupId` in the same statement
 * (rather than a pre-check + delete): `DELETE ... WHERE id = ANY(...) AND
 * group_id = ...`. Their owned data (grades, snapshot_grades, photo bytes)
 * cascades away via the existing `ON DELETE CASCADE` / same-row columns —
 * one set-based statement instead of a loop over the single-row delete.
 * Wrapped in an explicit transaction for symmetry with `moveStudents` and so
 * a future extra step can't accidentally split it unprotected. If the
 * deleted row count doesn't match the requested count, some id didn't belong
 * to the group: rolls back and reports the mismatch instead of partially
 * deleting.
 */
export async function bulkRemove(
  groupId: string,
  studentIds: string[],
): Promise<BulkRemoveResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const deleted = await client.query(
      "DELETE FROM students WHERE id = ANY($1::uuid[]) AND group_id = $2",
      [studentIds, groupId],
    );
    if (deleted.rowCount !== studentIds.length) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "students-not-in-group" };
    }

    await client.query("COMMIT");
    return { ok: true };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export type MoveStudentsResult =
  | { ok: true }
  | { ok: false; reason: "students-not-in-origin" }
  | { ok: false; reason: "destination-not-found" };

/**
 * Moves the given students from the origin group to the destination group,
 * transactionally (all-or-nothing): re-checks every student still belongs to
 * the origin group and the destination group still exists (both inside the
 * transaction, `FOR UPDATE` on the students to guard against a concurrent
 * move of the same rows), deletes their grades, deletes their snapshot_grades
 * rows scoped to the origin group's snapshots only, then updates group_id and
 * resets promotes. Returns a typed failure reason instead of throwing so the
 * service can turn it into the right domain error.
 */
export async function moveStudents(
  originGroupId: string,
  studentIds: string[],
  destinationGroupId: string,
): Promise<MoveStudentsResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const owned = await client.query(
      `SELECT id FROM students WHERE group_id = $1 AND id = ANY($2::uuid[]) FOR UPDATE`,
      [originGroupId, studentIds],
    );
    if (owned.rowCount !== studentIds.length) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "students-not-in-origin" };
    }

    const destination = await client.query("SELECT id FROM groups WHERE id = $1", [
      destinationGroupId,
    ]);
    if (destination.rowCount === 0) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "destination-not-found" };
    }

    await client.query(
      `DELETE FROM snapshot_grades
       WHERE student_id = ANY($1::uuid[])
         AND snapshot_id IN (SELECT id FROM group_snapshots WHERE group_id = $2)`,
      [studentIds, originGroupId],
    );
    await client.query("DELETE FROM grades WHERE student_id = ANY($1::uuid[])", [studentIds]);
    await client.query(
      `UPDATE students SET group_id = $1, promotes = false WHERE id = ANY($2::uuid[])`,
      [destinationGroupId, studentIds],
    );

    await client.query("COMMIT");
    return { ok: true };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function getPhoto(groupId: string, studentId: string): Promise<StudentPhoto | null> {
  const result = await pool.query<{ photo: Buffer | null; photo_mime: string | null }>(
    "SELECT photo, photo_mime FROM students WHERE id = $1 AND group_id = $2",
    [studentId, groupId],
  );

  const row = result.rows[0];
  if (!row || !row.photo || !row.photo_mime) return null;

  return { bytes: row.photo, mime: row.photo_mime };
}

export async function setPhoto(
  groupId: string,
  studentId: string,
  photo: StudentPhoto,
): Promise<boolean> {
  const result = await pool.query(
    "UPDATE students SET photo = $3, photo_mime = $4 WHERE id = $1 AND group_id = $2",
    [studentId, groupId, photo.bytes, photo.mime],
  );

  return (result.rowCount ?? 0) > 0;
}

export async function clearPhoto(groupId: string, studentId: string): Promise<boolean> {
  const result = await pool.query(
    "UPDATE students SET photo = NULL, photo_mime = NULL WHERE id = $1 AND group_id = $2",
    [studentId, groupId],
  );

  return (result.rowCount ?? 0) > 0;
}
