import { pool } from "@/server/db/client";
import type { Group, GroupSummary, ObserverSummary } from "./groups.types";

interface GroupRow {
  id: string;
  name: string;
  code: string;
  classroom: string | null;
  tutor_id: string;
  study_id: string | null;
  study_name: string | null;
  level: number | null;
}

function toGroup(row: GroupRow): Group {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    classroom: row.classroom,
    tutorId: row.tutor_id,
    studyId: row.study_id,
    studyName: row.study_name,
    level: row.level,
  };
}

// Joins studies so a group's study name is always available alongside its
// study_id, without a separate lookup at each call site.
const GROUP_COLUMNS_JOINED = `g.id, g.name, g.code, g.classroom, g.tutor_id,
       g.study_id, s.name AS study_name, g.level`;
const GROUP_FROM_JOINED = "FROM groups g LEFT JOIN studies s ON s.id = g.study_id";

export async function isGroupTutor(userId: string, groupId: string): Promise<boolean> {
  const result = await pool.query(
    "SELECT 1 FROM groups WHERE id = $1 AND tutor_id = $2",
    [groupId, userId],
  );

  return (result.rowCount ?? 0) > 0;
}

export async function isGroupObserver(userId: string, groupId: string): Promise<boolean> {
  const result = await pool.query(
    "SELECT 1 FROM group_observers WHERE group_id = $1 AND user_id = $2",
    [groupId, userId],
  );

  return (result.rowCount ?? 0) > 0;
}

export async function isTutorOfAnyGroup(userId: string): Promise<boolean> {
  const result = await pool.query("SELECT 1 FROM groups WHERE tutor_id = $1 LIMIT 1", [userId]);

  return (result.rowCount ?? 0) > 0;
}

/**
 * Batch version of `isTutorOfAnyGroup`: which of the given candidate user
 * ids tutor at least one group. Same criterion (`tutor_id` on `groups`), one
 * query for the whole set instead of one call per candidate.
 */
export async function findTutorIds(userIds: string[]): Promise<Set<string>> {
  if (userIds.length === 0) return new Set();

  const result = await pool.query<{ tutor_id: string }>(
    "SELECT DISTINCT tutor_id FROM groups WHERE tutor_id = ANY($1::uuid[])",
    [userIds],
  );

  return new Set(result.rows.map((row) => row.tutor_id));
}

export async function findGroupById(id: string): Promise<Group | null> {
  const result = await pool.query<GroupRow>(
    `SELECT ${GROUP_COLUMNS_JOINED} ${GROUP_FROM_JOINED} WHERE g.id = $1`,
    [id],
  );

  const row = result.rows[0];
  return row ? toGroup(row) : null;
}

export async function findGroupByCode(code: string): Promise<Group | null> {
  const result = await pool.query<GroupRow>(
    `SELECT ${GROUP_COLUMNS_JOINED} ${GROUP_FROM_JOINED} WHERE g.code = $1`,
    [code],
  );

  const row = result.rows[0];
  return row ? toGroup(row) : null;
}

export async function findGroupByName(name: string): Promise<Group | null> {
  const result = await pool.query<GroupRow>(
    `SELECT ${GROUP_COLUMNS_JOINED} ${GROUP_FROM_JOINED} WHERE g.name = $1`,
    [name],
  );

  const row = result.rows[0];
  return row ? toGroup(row) : null;
}

interface GroupSummaryRow {
  id: string;
  name: string;
  code: string;
  classroom: string | null;
  tutor_id: string;
  tutor_first_name: string;
  tutor_last_name: string;
  observer_count: string;
  study_id: string | null;
  study_name: string | null;
  level: number | null;
}

function toGroupSummary(row: GroupSummaryRow): GroupSummary {
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    classroom: row.classroom,
    tutorId: row.tutor_id,
    tutorName: `${row.tutor_first_name} ${row.tutor_last_name}`,
    observerCount: Number(row.observer_count),
    studyId: row.study_id,
    studyName: row.study_name,
    level: row.level,
  };
}

export async function listGroups(): Promise<GroupSummary[]> {
  const result = await pool.query<GroupSummaryRow>(
    `SELECT
       g.id,
       g.name,
       g.code,
       g.classroom,
       g.tutor_id,
       u.first_name AS tutor_first_name,
       u.last_name AS tutor_last_name,
       count(o.user_id)::text AS observer_count,
       g.study_id,
       s.name AS study_name,
       g.level
     FROM groups g
     JOIN users u ON u.id = g.tutor_id
     LEFT JOIN group_observers o ON o.group_id = g.id
     LEFT JOIN studies s ON s.id = g.study_id
     GROUP BY g.id, g.name, g.code, g.classroom, g.tutor_id, u.first_name, u.last_name,
              g.study_id, s.name, g.level
     ORDER BY g.name`,
  );

  return result.rows.map(toGroupSummary);
}

export async function listGroupsForUser(userId: string): Promise<GroupSummary[]> {
  const result = await pool.query<GroupSummaryRow>(
    `SELECT
       g.id,
       g.name,
       g.code,
       g.classroom,
       g.tutor_id,
       u.first_name AS tutor_first_name,
       u.last_name AS tutor_last_name,
       count(o.user_id)::text AS observer_count,
       g.study_id,
       s.name AS study_name,
       g.level
     FROM groups g
     JOIN users u ON u.id = g.tutor_id
     LEFT JOIN group_observers o ON o.group_id = g.id
     LEFT JOIN studies s ON s.id = g.study_id
     WHERE g.tutor_id = $1
        OR EXISTS (
          SELECT 1 FROM group_observers me
          WHERE me.group_id = g.id AND me.user_id = $1
        )
     GROUP BY g.id, g.name, g.code, g.classroom, g.tutor_id, u.first_name, u.last_name,
              g.study_id, s.name, g.level
     ORDER BY g.name`,
    [userId],
  );

  return result.rows.map(toGroupSummary);
}

export interface GroupInput {
  name: string;
  code: string;
  classroom: string | null;
  tutorId: string;
  studyId: string | null;
  level: number | null;
}

// INSERT/UPDATE ... RETURNING cannot express the studies join, so both
// writes return only the plain group id and re-read the joined row via
// findGroupById — a second cheap indexed lookup, not a second round of
// business logic.
export async function createGroup(input: GroupInput): Promise<Group> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, code, classroom, tutor_id, study_id, level)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id`,
    [input.name, input.code, input.classroom, input.tutorId, input.studyId, input.level],
  );

  const group = await findGroupById(result.rows[0].id);
  if (!group) throw new Error("Failed to read back the created group.");
  return group;
}

export async function updateGroup(groupId: string, input: GroupInput): Promise<Group> {
  await pool.query(
    `UPDATE groups
     SET name = $2, code = $3, classroom = $4, tutor_id = $5, study_id = $6, level = $7
     WHERE id = $1`,
    [groupId, input.name, input.code, input.classroom, input.tutorId, input.studyId, input.level],
  );

  const group = await findGroupById(groupId);
  if (!group) throw new Error("Failed to read back the updated group.");
  return group;
}

export async function deleteGroup(groupId: string): Promise<void> {
  await pool.query("DELETE FROM groups WHERE id = $1", [groupId]);
}

export async function addObserver(groupId: string, userId: string): Promise<void> {
  await pool.query(
    `INSERT INTO group_observers (group_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (group_id, user_id) DO NOTHING`,
    [groupId, userId],
  );
}

export async function removeObserver(groupId: string, userId: string): Promise<void> {
  await pool.query("DELETE FROM group_observers WHERE group_id = $1 AND user_id = $2", [
    groupId,
    userId,
  ]);
}

export async function listObserversForGroup(groupId: string): Promise<ObserverSummary[]> {
  const result = await pool.query<{
    id: string;
    first_name: string;
    last_name: string;
    email: string;
  }>(
    `SELECT u.id, u.first_name, u.last_name, u.email
     FROM group_observers o
     JOIN users u ON u.id = o.user_id
     WHERE o.group_id = $1
     ORDER BY u.last_name, u.first_name`,
    [groupId],
  );

  return result.rows.map((row) => ({
    id: row.id,
    name: `${row.first_name} ${row.last_name}`,
    email: row.email,
  }));
}
