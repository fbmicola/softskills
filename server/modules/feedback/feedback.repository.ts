import { pool } from "@/server/db/client";

export type SendStatus = "sent" | "failed";

export interface SendEntry {
  groupId: string;
  studentId: string;
  sentByUserId: string;
  recipientEmail: string;
  status: SendStatus;
  postmarkMessageId: string | null;
  errorMessage: string | null;
}

/** Records one attempted send for one student. Never stores the email body. */
export async function insertSend(entry: SendEntry): Promise<void> {
  await pool.query(
    `INSERT INTO feedback_sends
       (group_id, student_id, sent_by_user_id, recipient_email, status, postmark_message_id, error_message)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      entry.groupId,
      entry.studentId,
      entry.sentByUserId,
      entry.recipientEmail,
      entry.status,
      entry.postmarkMessageId,
      entry.errorMessage,
    ],
  );
}

/**
 * The timestamp of the group's most recent send attempt (successful or
 * failed), or `null` if the group has never had one. Sole source for the
 * per-group rate limit — no in-memory state.
 */
export async function latestSendAt(groupId: string): Promise<Date | null> {
  const result = await pool.query<{ latest: Date | null }>(
    "SELECT MAX(created_at) AS latest FROM feedback_sends WHERE group_id = $1",
    [groupId],
  );
  return result.rows[0]?.latest ?? null;
}
