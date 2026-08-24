-- Per-tutor feedback email template: the prose seed around the fixed,
-- code-rendered blocks (competency scores, final score, footer). Nullable,
-- no default — an existing row's NULL means "use the system default text"
-- for that slot, so this ships with zero visible change until a tutor
-- explicitly sets one of these fields.

ALTER TABLE user_preferences ADD COLUMN feedback_salutation TEXT;
ALTER TABLE user_preferences ADD COLUMN feedback_intro TEXT;
ALTER TABLE user_preferences ADD COLUMN feedback_closing TEXT;
