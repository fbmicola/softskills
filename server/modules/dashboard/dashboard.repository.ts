import { pool } from "@/server/db/client";

const RECENT_LIMIT = 5;

export interface UserCountsRow {
  total: number;
  local: number;
  google: number;
  admins: number;
}

/** Total users, split by login method, plus how many hold the admin flag. */
export async function countUsers(): Promise<UserCountsRow> {
  const result = await pool.query<{ total: string; local: string; google: string; admins: string }>(
    `SELECT
       COUNT(*) AS total,
       COUNT(*) FILTER (WHERE login_method = 'local') AS local,
       COUNT(*) FILTER (WHERE login_method = 'google') AS google,
       COUNT(*) FILTER (WHERE is_admin) AS admins
     FROM users`,
  );
  const row = result.rows[0];
  return {
    total: Number(row.total),
    local: Number(row.local),
    google: Number(row.google),
    admins: Number(row.admins),
  };
}

export async function countGroups(): Promise<number> {
  const result = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM groups");
  return Number(result.rows[0].count);
}

export async function countStudents(): Promise<number> {
  const result = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM students");
  return Number(result.rows[0].count);
}

export async function countCompetencies(): Promise<number> {
  const result = await pool.query<{ count: string }>("SELECT COUNT(*) AS count FROM competencies");
  return Number(result.rows[0].count);
}

export async function countDistinctTutors(): Promise<number> {
  const result = await pool.query<{ count: string }>(
    "SELECT COUNT(DISTINCT tutor_id) AS count FROM groups",
  );
  return Number(result.rows[0].count);
}

export async function countDistinctObservers(): Promise<number> {
  const result = await pool.query<{ count: string }>(
    "SELECT COUNT(DISTINCT user_id) AS count FROM group_observers",
  );
  return Number(result.rows[0].count);
}

export interface GroupsByStudyLevelRow {
  study_name: string | null;
  level: number | null;
  count: string;
}

/** Group counts grouped by study + level ("Sense estudi" applied by the service for nulls). */
export async function groupsByStudyAndLevel(): Promise<GroupsByStudyLevelRow[]> {
  const result = await pool.query<GroupsByStudyLevelRow>(
    `SELECT s.name AS study_name, g.level, COUNT(*) AS count
     FROM groups g
     LEFT JOIN studies s ON s.id = g.study_id
     GROUP BY s.name, g.level
     ORDER BY s.name NULLS LAST, g.level NULLS LAST`,
  );
  return result.rows;
}

export interface GroupWeightSumRow {
  group_id: string;
  group_name: string;
  total_weight: string;
}

/**
 * Every group with its competency weight sum (0 when it has no assigned
 * competencies, via LEFT JOIN — so an unconfigured group still appears and
 * still counts as invalid, matching the "weights sum to 100%" rule). This is
 * also the master group list for the "ready groups" ratio.
 */
export async function groupWeightSums(): Promise<GroupWeightSumRow[]> {
  const result = await pool.query<GroupWeightSumRow>(
    `SELECT g.id AS group_id, g.name AS group_name, COALESCE(SUM(gc.weight), 0) AS total_weight
     FROM groups g
     LEFT JOIN group_competencies gc ON gc.group_id = g.id
     GROUP BY g.id, g.name
     ORDER BY g.name`,
  );
  return result.rows;
}

export interface StudentEvaluationRow {
  student_id: string;
  group_id: string;
  group_name: string;
  assigned_count: string;
  graded_count: string;
  raw_score: string;
}

/**
 * One row per student with: how many competencies their group has assigned,
 * how many of those this student has a grade for, and the raw weighted score
 * over the graded ones (only meaningful when assigned_count = graded_count).
 * A student is "complete" (all grades present, per `finalScore`'s gating)
 * exactly when assigned_count = graded_count AND assigned_count > 0 — a
 * student in a group with zero assigned competencies is never complete, so
 * it is excluded from both the histogram and the "ready" computation rather
 * than counted as vacuously done. Single set-based query, no per-group loop.
 */
export async function studentEvaluationStatus(): Promise<StudentEvaluationRow[]> {
  const result = await pool.query<StudentEvaluationRow>(
    `SELECT
       s.id AS student_id,
       s.group_id,
       g.name AS group_name,
       COALESCE(a.total, 0) AS assigned_count,
       COUNT(gr.id) AS graded_count,
       COALESCE(SUM(gr.grade * gc.weight), 0) / 100.0 AS raw_score
     FROM students s
     JOIN groups g ON g.id = s.group_id
     LEFT JOIN group_competencies gc ON gc.group_id = s.group_id
     LEFT JOIN grades gr ON gr.student_id = s.id AND gr.group_competency_id = gc.id
     LEFT JOIN (
       SELECT group_id, COUNT(*) AS total FROM group_competencies GROUP BY group_id
     ) a ON a.group_id = s.group_id
     GROUP BY s.id, s.group_id, g.name, a.total`,
  );
  return result.rows;
}

export interface FeedbackOutcomeRow {
  status: string;
  count: string;
}

export async function feedbackOutcomeCounts(): Promise<FeedbackOutcomeRow[]> {
  const result = await pool.query<FeedbackOutcomeRow>(
    "SELECT status, COUNT(*) AS count FROM feedback_sends GROUP BY status",
  );
  return result.rows;
}

export interface StudentWithoutEmailRow {
  student_id: string;
  first_name: string;
  last_name: string;
  group_id: string;
  group_name: string;
}

export async function studentsWithoutEmail(): Promise<StudentWithoutEmailRow[]> {
  const result = await pool.query<StudentWithoutEmailRow>(
    `SELECT s.id AS student_id, s.first_name, s.last_name, s.group_id, g.name AS group_name
     FROM students s
     JOIN groups g ON g.id = s.group_id
     WHERE s.email IS NULL OR s.email = ''
     ORDER BY g.name, s.last_name, s.first_name`,
  );
  return result.rows;
}

export interface RecentUserRow {
  id: string;
  first_name: string;
  last_name: string;
  created_at: Date;
}

export async function recentUsers(limit = RECENT_LIMIT): Promise<RecentUserRow[]> {
  const result = await pool.query<RecentUserRow>(
    "SELECT id, first_name, last_name, created_at FROM users ORDER BY created_at DESC LIMIT $1",
    [limit],
  );
  return result.rows;
}

export interface RecentFeedbackSendRow {
  id: string;
  group_id: string;
  group_name: string;
  status: string;
  created_at: Date;
}

export async function recentFeedbackSends(limit = RECENT_LIMIT): Promise<RecentFeedbackSendRow[]> {
  const result = await pool.query<RecentFeedbackSendRow>(
    `SELECT fs.id, fs.group_id, g.name AS group_name, fs.status, fs.created_at
     FROM feedback_sends fs
     JOIN groups g ON g.id = fs.group_id
     ORDER BY fs.created_at DESC
     LIMIT $1`,
    [limit],
  );
  return result.rows;
}

export interface RecentSnapshotRow {
  id: string;
  group_id: string;
  group_name: string;
  snapshot_date: Date;
}

export async function recentSnapshots(limit = RECENT_LIMIT): Promise<RecentSnapshotRow[]> {
  const result = await pool.query<RecentSnapshotRow>(
    `SELECT gs.id, gs.group_id, g.name AS group_name, gs.snapshot_date
     FROM group_snapshots gs
     JOIN groups g ON g.id = gs.group_id
     ORDER BY gs.snapshot_date DESC
     LIMIT $1`,
    [limit],
  );
  return result.rows;
}
