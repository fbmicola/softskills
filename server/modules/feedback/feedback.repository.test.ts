import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { pool } from "@/server/db/client";
import { insertSend, latestSendAt } from "./feedback.repository";

const TUTOR_EMAIL = "feedback-repo-test-tutor@insbaixcamp.cat";

let tutorId: string;
let groupId: string;
let emptyGroupId: string;
let studentId: string;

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
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Feedback Base', 'FB-BASE', $1) RETURNING id",
      [tutorId],
    )
  ).rows[0].id;
  emptyGroupId = (
    await pool.query<{ id: string }>(
      "INSERT INTO groups (name, code, tutor_id) VALUES ('Feedback Empty', 'FB-EMPTY', $1) RETURNING id",
      [tutorId],
    )
  ).rows[0].id;

  studentId = (
    await pool.query<{ id: string }>(
      `INSERT INTO students (group_id, first_name, last_name, promotes)
       VALUES ($1, 'Aina', 'Roca', false) RETURNING id`,
      [groupId],
    )
  ).rows[0].id;
});

afterAll(async () => {
  await pool.query("DELETE FROM groups WHERE id = ANY($1)", [[groupId, emptyGroupId]]);
  await pool.query("DELETE FROM users WHERE email = $1", [TUTOR_EMAIL]);
});

describe("insertSend / latestSendAt", () => {
  it("returns null for a group with no send history", async () => {
    expect(await latestSendAt(emptyGroupId)).toBeNull();
  });

  it("persists a successful send with its Postmark id", async () => {
    await insertSend({
      groupId,
      studentId,
      sentByUserId: tutorId,
      recipientEmail: "aina@example.com",
      status: "sent",
      postmarkMessageId: "pm-123",
      errorMessage: null,
    });

    const row = await pool.query(
      "SELECT status, postmark_message_id, error_message FROM feedback_sends WHERE group_id = $1 ORDER BY created_at DESC LIMIT 1",
      [groupId],
    );
    expect(row.rows[0]).toEqual({
      status: "sent",
      postmark_message_id: "pm-123",
      error_message: null,
    });
  });

  it("persists a failed send with its error message", async () => {
    await insertSend({
      groupId,
      studentId,
      sentByUserId: tutorId,
      recipientEmail: "aina@example.com",
      status: "failed",
      postmarkMessageId: null,
      errorMessage: "inactive recipient",
    });

    const row = await pool.query(
      "SELECT status, postmark_message_id, error_message FROM feedback_sends WHERE group_id = $1 ORDER BY created_at DESC LIMIT 1",
      [groupId],
    );
    expect(row.rows[0]).toEqual({
      status: "failed",
      postmark_message_id: null,
      error_message: "inactive recipient",
    });
  });

  it("returns the newest created_at once sends exist", async () => {
    const latest = await latestSendAt(groupId);
    expect(latest).not.toBeNull();
    expect(latest!.getTime()).toBeLessThanOrEqual(Date.now());
    expect(latest!.getTime()).toBeGreaterThan(Date.now() - 60_000);
  });
});
