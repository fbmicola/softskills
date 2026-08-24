-- Audit trail of feedback email sends: one row per attempted student per
-- bulk send (not one row per bulk send), so it directly answers "was this
-- student's data emailed, to what address, when, by whom, and did it
-- succeed" and doubles as the sole source for the per-group rate limit
-- (MAX(created_at) for the group). The email body itself is never stored
-- here — only recipient, status, and identifying metadata.

CREATE TABLE feedback_sends (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  sent_by_user_id uuid NOT NULL REFERENCES users (id) ON DELETE RESTRICT,
  recipient_email TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('sent', 'failed')),
  postmark_message_id TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX feedback_sends_group_id_created_at_idx ON feedback_sends (group_id, created_at DESC);
