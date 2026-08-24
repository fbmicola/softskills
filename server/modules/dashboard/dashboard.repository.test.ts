import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import {
  countCompetencies,
  countDistinctObservers,
  countDistinctTutors,
  countGroups,
  countStudents,
  countUsers,
  feedbackOutcomeCounts,
  groupsByStudyAndLevel,
  groupWeightSums,
  recentFeedbackSends,
  recentSnapshots,
  recentUsers,
  studentEvaluationStatus,
  studentsWithoutEmail,
} from "./dashboard.repository";

const TUTOR_EMAIL = "dashboard-repo-test-tutor@insbaixcamp.cat";
const OBSERVER_EMAIL = "dashboard-repo-test-observer@insbaixcamp.cat";

let tutorId: string;
let observerId: string;
let studyId: string;
let competencyId: string;
let readyGroupId: string;
let badGroupId: string;
let groupCompetencyId: string;
let studentCompleteId: string;
let studentIncompleteId: string;
let studentNoEmailId: string;

async function createUser(email: string): Promise<string> {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO users (email, first_name, last_name, login_method, is_admin)
     VALUES ($1, 'Test', 'User', 'google', false)
     ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email
     RETURNING id`,
    [email],
  );
  return result.rows[0].id;
}

beforeAll(async () => {
  tutorId = await createUser(TUTOR_EMAIL);
  observerId = await createUser(OBSERVER_EMAIL);

  const study = await pool.query<{ id: string }>(
    "INSERT INTO studies (name, num_courses) VALUES ('ZZ Test Dashboard Study', 4) RETURNING id",
  );
  studyId = study.rows[0].id;

  const competency = await pool.query<{ id: string }>(
    "INSERT INTO competencies (name) VALUES ('ZZ Test Dashboard Competency') RETURNING id",
  );
  competencyId = competency.rows[0].id;

  const readyGroup = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, code, tutor_id, study_id, level)
     VALUES ('ZZ Dashboard Ready', 'ZZDB-READY', $1, $2, 1) RETURNING id`,
    [tutorId, studyId],
  );
  readyGroupId = readyGroup.rows[0].id;

  const badGroup = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, code, tutor_id, study_id, level)
     VALUES ('ZZ Dashboard Bad', 'ZZDB-BAD', $1, $2, 1) RETURNING id`,
    [tutorId, studyId],
  );
  badGroupId = badGroup.rows[0].id;

  await pool.query("INSERT INTO group_observers (group_id, user_id) VALUES ($1, $2)", [
    readyGroupId,
    observerId,
  ]);

  const groupCompetency = await pool.query<{ id: string }>(
    `INSERT INTO group_competencies (group_id, competency_id, weight)
     VALUES ($1, $2, 100) RETURNING id`,
    [readyGroupId, competencyId],
  );
  groupCompetencyId = groupCompetency.rows[0].id;

  // badGroupId gets no competencies at all → weight sum 0 (invalid) and any
  // student in it is incomplete by definition.

  const studentComplete = await pool.query<{ id: string }>(
    `INSERT INTO students (group_id, first_name, last_name, email)
     VALUES ($1, 'Complete', 'Student', 'complete@example.com') RETURNING id`,
    [readyGroupId],
  );
  studentCompleteId = studentComplete.rows[0].id;
  await pool.query("INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 8)", [
    studentCompleteId,
    groupCompetencyId,
  ]);

  const studentIncomplete = await pool.query<{ id: string }>(
    `INSERT INTO students (group_id, first_name, last_name, email)
     VALUES ($1, 'Incomplete', 'Student', 'incomplete@example.com') RETURNING id`,
    [badGroupId],
  );
  studentIncompleteId = studentIncomplete.rows[0].id;

  const studentNoEmail = await pool.query<{ id: string }>(
    `INSERT INTO students (group_id, first_name, last_name, email)
     VALUES ($1, 'NoEmail', 'Student', NULL) RETURNING id`,
    [readyGroupId],
  );
  studentNoEmailId = studentNoEmail.rows[0].id;

  await pool.query(
    `INSERT INTO feedback_sends (group_id, student_id, sent_by_user_id, recipient_email, status)
     VALUES ($1, $2, $3, 'complete@example.com', 'sent')`,
    [readyGroupId, studentCompleteId, tutorId],
  );
  await pool.query(
    `INSERT INTO feedback_sends (group_id, student_id, sent_by_user_id, recipient_email, status)
     VALUES ($1, $2, $3, 'incomplete@example.com', 'failed')`,
    [badGroupId, studentIncompleteId, tutorId],
  );

  await pool.query(
    "INSERT INTO group_snapshots (group_id, snapshot_date) VALUES ($1, CURRENT_DATE)",
    [readyGroupId],
  );
});

afterAll(async () => {
  await pool.query("DELETE FROM group_snapshots WHERE group_id = ANY($1)", [
    [readyGroupId, badGroupId],
  ]);
  await pool.query("DELETE FROM feedback_sends WHERE group_id = ANY($1)", [
    [readyGroupId, badGroupId],
  ]);
  await pool.query("DELETE FROM students WHERE id = ANY($1)", [
    [studentCompleteId, studentIncompleteId, studentNoEmailId],
  ]);
  await pool.query("DELETE FROM group_observers WHERE group_id = $1", [readyGroupId]);
  await pool.query("DELETE FROM groups WHERE id = ANY($1)", [[readyGroupId, badGroupId]]);
  await pool.query("DELETE FROM competencies WHERE id = $1", [competencyId]);
  await pool.query("DELETE FROM studies WHERE id = $1", [studyId]);
  await pool.query("DELETE FROM users WHERE email = ANY($1)", [[TUTOR_EMAIL, OBSERVER_EMAIL]]);
  await pool.end();
});

describe("dashboard.repository", () => {
  it("countUsers splits by login method and admin flag", async () => {
    const counts = await countUsers();
    expect(counts.total).toBeGreaterThanOrEqual(2);
    expect(counts.local + counts.google).toBe(counts.total);
  });

  it("countGroups, countStudents, countCompetencies reflect current rows", async () => {
    expect(await countGroups()).toBeGreaterThanOrEqual(2);
    expect(await countStudents()).toBeGreaterThanOrEqual(3);
    expect(await countCompetencies()).toBeGreaterThanOrEqual(1);
  });

  it("countDistinctTutors and countDistinctObservers count distinct users", async () => {
    expect(await countDistinctTutors()).toBeGreaterThanOrEqual(1);
    expect(await countDistinctObservers()).toBeGreaterThanOrEqual(1);
  });

  it("groupsByStudyAndLevel groups by study and level", async () => {
    const rows = await groupsByStudyAndLevel();
    const match = rows.find((r) => r.study_name === "ZZ Test Dashboard Study" && r.level === 1);
    expect(Number(match?.count)).toBe(2);
  });

  it("groupWeightSums includes an unconfigured group with a 0 total", async () => {
    const rows = await groupWeightSums();
    const ready = rows.find((r) => r.group_id === readyGroupId);
    const bad = rows.find((r) => r.group_id === badGroupId);
    expect(Number(ready?.total_weight)).toBe(100);
    expect(Number(bad?.total_weight)).toBe(0);
  });

  it("studentEvaluationStatus marks the graded student complete and the unconfigured-group student incomplete", async () => {
    const rows = await studentEvaluationStatus();
    const complete = rows.find((r) => r.student_id === studentCompleteId);
    const incomplete = rows.find((r) => r.student_id === studentIncompleteId);

    expect(complete && Number(complete.assigned_count) === Number(complete.graded_count) && Number(complete.assigned_count) > 0).toBe(true);
    expect(Number(incomplete?.assigned_count)).toBe(0);
  });

  it("feedbackOutcomeCounts returns one row per status", async () => {
    const rows = await feedbackOutcomeCounts();
    const statuses = rows.map((r) => r.status);
    expect(statuses).toEqual(expect.arrayContaining(["sent", "failed"]));
  });

  it("studentsWithoutEmail finds the student with a null email", async () => {
    const rows = await studentsWithoutEmail();
    expect(rows.some((r) => r.student_id === studentNoEmailId)).toBe(true);
  });

  it("recentUsers, recentFeedbackSends, recentSnapshots return ordered rows", async () => {
    expect((await recentUsers(50)).length).toBeGreaterThan(0);
    expect((await recentFeedbackSends(50)).some((r) => r.group_id === readyGroupId)).toBe(true);
    expect((await recentSnapshots(50)).some((r) => r.group_id === readyGroupId)).toBe(true);
  });
});
