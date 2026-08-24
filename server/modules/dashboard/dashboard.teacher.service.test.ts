import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import { getTeacherDashboard } from "./dashboard.service";

const TUTOR_EMAIL = "dashboard-teacher-test-tutor@insbaixcamp.cat";
const OTHER_TUTOR_EMAIL = "dashboard-teacher-test-other-tutor@insbaixcamp.cat";

let tutorId: string;
let otherTutorId: string;
let competencyId: string;
let groupBalancedId: string;
let groupPendingId: string;
let groupObservedId: string;
let groupCompetencyId: string;
let studentBalancedId: string;
let studentPendingId: string;
let studentObservedId: string;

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
  otherTutorId = await createUser(OTHER_TUTOR_EMAIL);

  const competency = await pool.query<{ id: string }>(
    "INSERT INTO competencies (name) VALUES ('ZZ Test Teacher Dashboard Competency') RETURNING id",
  );
  competencyId = competency.rows[0].id;

  // Tutored group #1: balanced weights, one graded (complete) student, fed back to.
  const groupBalanced = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, code, tutor_id) VALUES ('ZZ Teacher Balanced', 'ZZTD-BAL', $1) RETURNING id`,
    [tutorId],
  );
  groupBalancedId = groupBalanced.rows[0].id;

  const groupCompetency = await pool.query<{ id: string }>(
    `INSERT INTO group_competencies (group_id, competency_id, weight)
     VALUES ($1, $2, 100) RETURNING id`,
    [groupBalancedId, competencyId],
  );
  groupCompetencyId = groupCompetency.rows[0].id;

  const studentBalanced = await pool.query<{ id: string }>(
    `INSERT INTO students (group_id, first_name, last_name, email)
     VALUES ($1, 'Balanced', 'Student', 'balanced@example.com') RETURNING id`,
    [groupBalancedId],
  );
  studentBalancedId = studentBalanced.rows[0].id;
  await pool.query("INSERT INTO grades (student_id, group_competency_id, grade) VALUES ($1, $2, 8)", [
    studentBalancedId,
    groupCompetencyId,
  ]);
  await pool.query(
    `INSERT INTO feedback_sends (group_id, student_id, sent_by_user_id, recipient_email, status)
     VALUES ($1, $2, $3, 'balanced@example.com', 'sent')`,
    [groupBalancedId, studentBalancedId, tutorId],
  );

  // Tutored group #2: no competencies assigned (weights "pending"), one
  // student without an email — incomplete, and feedback never sent.
  const groupPending = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, code, tutor_id) VALUES ('ZZ Teacher Pending', 'ZZTD-PEND', $1) RETURNING id`,
    [tutorId],
  );
  groupPendingId = groupPending.rows[0].id;

  const studentPending = await pool.query<{ id: string }>(
    `INSERT INTO students (group_id, first_name, last_name, email)
     VALUES ($1, 'Pending', 'Student', NULL) RETURNING id`,
    [groupPendingId],
  );
  studentPendingId = studentPending.rows[0].id;

  // Observed-only group: tutored by someone else, tutor is only an observer.
  const groupObserved = await pool.query<{ id: string }>(
    `INSERT INTO groups (name, code, tutor_id) VALUES ('ZZ Teacher Observed', 'ZZTD-OBS', $1) RETURNING id`,
    [otherTutorId],
  );
  groupObservedId = groupObserved.rows[0].id;
  await pool.query("INSERT INTO group_observers (group_id, user_id) VALUES ($1, $2)", [
    groupObservedId,
    tutorId,
  ]);

  const studentObserved = await pool.query<{ id: string }>(
    `INSERT INTO students (group_id, first_name, last_name, email)
     VALUES ($1, 'Observed', 'Student', 'observed@example.com') RETURNING id`,
    [groupObservedId],
  );
  studentObservedId = studentObserved.rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM feedback_sends WHERE group_id = ANY($1)", [
    [groupBalancedId, groupPendingId, groupObservedId],
  ]);
  await pool.query("DELETE FROM students WHERE id = ANY($1)", [
    [studentBalancedId, studentPendingId, studentObservedId],
  ]);
  await pool.query("DELETE FROM group_observers WHERE group_id = $1", [groupObservedId]);
  await pool.query("DELETE FROM groups WHERE id = ANY($1)", [
    [groupBalancedId, groupPendingId, groupObservedId],
  ]);
  await pool.query("DELETE FROM competencies WHERE id = $1", [competencyId]);
  await pool.query("DELETE FROM users WHERE email = ANY($1)", [
    [TUTOR_EMAIL, OTHER_TUTOR_EMAIL],
  ]);
  await pool.end();
});

describe("getTeacherDashboard", () => {
  it("splits groups into tutored and observed-only, scoped to the given user", async () => {
    const data = await getTeacherDashboard(tutorId);

    const tutoredIds = data.tutoredGroups.map((g) => g.groupId);
    expect(tutoredIds).toEqual(expect.arrayContaining([groupBalancedId, groupPendingId]));
    expect(tutoredIds).not.toContain(groupObservedId);

    expect(data.observedGroups.map((g) => g.groupId)).toEqual([groupObservedId]);
  });

  it("computes per-group weight status and evaluated percentage", async () => {
    const data = await getTeacherDashboard(tutorId);

    const balanced = data.tutoredGroups.find((g) => g.groupId === groupBalancedId)!;
    const pending = data.tutoredGroups.find((g) => g.groupId === groupPendingId)!;

    expect(balanced.weightStatus).toBe("balanced");
    expect(balanced.evaluatedPercent).toBe(100);
    expect(pending.weightStatus).toBe("pending");
    expect(pending.evaluatedPercent).toBe(0);
  });

  it("aggregates KPIs over tutored groups only", async () => {
    const data = await getTeacherDashboard(tutorId);

    expect(data.kpis.tutoredGroups).toBe(2);
    expect(data.kpis.totalStudents).toBe(2); // balanced + pending groups' students, not the observed one
  });

  it("uses the group-averages chart when the user tutors more than one group", async () => {
    const data = await getTeacherDashboard(tutorId);

    expect(data.chart?.kind).toBe("group-averages");
    if (data.chart?.kind === "group-averages") {
      expect(data.chart.bars.map((b) => b.groupId)).toEqual(
        expect.arrayContaining([groupBalancedId, groupPendingId]),
      );
    }
  });

  it("scopes pending items to the user's own tutored groups", async () => {
    const data = await getTeacherDashboard(tutorId);

    expect(data.pending.invalidWeightGroups.map((g) => g.groupId)).toEqual([groupPendingId]);
    expect(data.pending.incompleteEvaluationGroups.map((g) => g.groupId)).toEqual([groupPendingId]);
    expect(data.pending.studentsWithoutEmail.map((s) => s.studentId)).toEqual([studentPendingId]);
  });

  it("formats feedback staleness per tutored group, including never-sent", async () => {
    const data = await getTeacherDashboard(tutorId);

    const balanced = data.pending.feedbackStaleness.find((f) => f.groupId === groupBalancedId)!;
    const pending = data.pending.feedbackStaleness.find((f) => f.groupId === groupPendingId)!;

    expect(balanced.daysSince).toBe(0);
    expect(pending.lastSentAt).toBeNull();
    expect(pending.daysSince).toBeNull();
  });

  it("returns an empty scoped view for a user with no groups at all", async () => {
    const strangerId = await createUser("dashboard-teacher-test-stranger@insbaixcamp.cat");
    const data = await getTeacherDashboard(strangerId);

    expect(data.tutoredGroups).toEqual([]);
    expect(data.observedGroups).toEqual([]);
    expect(data.chart).toBeNull();
    expect(data.kpis).toEqual({
      tutoredGroups: 0,
      totalStudents: 0,
      aggregateAverage: null,
      promotesCount: 0,
    });

    await pool.query("DELETE FROM users WHERE id = $1", [strangerId]);
  });
});
