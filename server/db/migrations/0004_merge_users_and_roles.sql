-- Merges admin_user + tutor into a single users table, adds groups +
-- group_observers, and repoints tutor_preferences (renamed to
-- user_preferences) at users instead of the soon-to-be-dropped tutor table.

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  login_method TEXT NOT NULL CHECK (login_method IN ('local', 'google')),
  password_hash TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Backfill preserving original ids: user_preferences (renamed below) still
-- references the tutor's existing id, so ids must carry over unchanged.
-- Names are not available on admin_user (it predates first/last name
-- columns); a fixed placeholder is used here since this is a one-time
-- historical backfill — ADMIN_FIRST_NAME/ADMIN_LAST_NAME are used by
-- server/db/seed-admin.ts for any future/fresh admin bootstrap.
INSERT INTO users (id, email, first_name, last_name, login_method, password_hash, is_admin, created_at)
SELECT id, email, 'Admin', 'Administrador', 'local', password_hash, true, created_at
FROM admin_user;

-- users.email UNIQUE naturally aborts (and rolls back, per the migration
-- runner's transaction) if a tutor email collides with the admin's.
INSERT INTO users (id, email, first_name, last_name, login_method, password_hash, is_admin, created_at)
SELECT id, email, first_name, last_name, 'google', NULL, false, created_at
FROM tutor;

CREATE TABLE groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id UUID NOT NULL REFERENCES users (id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE group_observers (
  group_id UUID NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  PRIMARY KEY (group_id, user_id)
);

ALTER TABLE tutor_preferences RENAME TO user_preferences;
ALTER TABLE user_preferences RENAME COLUMN tutor_id TO user_id;
ALTER TABLE user_preferences RENAME CONSTRAINT tutor_preferences_pkey TO user_preferences_pkey;
ALTER TABLE user_preferences DROP CONSTRAINT tutor_preferences_tutor_id_fkey;
ALTER TABLE user_preferences
  ADD CONSTRAINT user_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE;

DROP TABLE admin_user;
DROP TABLE tutor;
