-- Deleting a user who has ever sent feedback must not be blocked forever.
-- sent_by_user_id becomes nullable with ON DELETE SET NULL: deleting the
-- sender preserves the send record (group, student, recipient, timestamp,
-- status) and only the sender reference goes to NULL ("deleted user").
-- The rate-limit computation (MAX(created_at)) doesn't reference the
-- sender, so it is unaffected.

ALTER TABLE feedback_sends ALTER COLUMN sent_by_user_id DROP NOT NULL;

ALTER TABLE feedback_sends DROP CONSTRAINT feedback_sends_sent_by_user_id_fkey;
ALTER TABLE feedback_sends
  ADD CONSTRAINT feedback_sends_sent_by_user_id_fkey
  FOREIGN KEY (sent_by_user_id) REFERENCES users (id) ON DELETE SET NULL;
