-- Adds group identity fields (name, code, classroom) and an optional unique
-- teacher code on users. Existing group rows are backfilled with non-colliding
-- values derived from their own id before the NOT NULL / UNIQUE constraints go
-- on, so no existing row is left violating a constraint (and none is deleted).

-- users.codi_docent: optional, unique among non-null values.
ALTER TABLE users ADD COLUMN codi_docent TEXT;
CREATE UNIQUE INDEX users_codi_docent_unique
  ON users (codi_docent)
  WHERE codi_docent IS NOT NULL;

-- groups: classroom is optional; name and code are required going forward.
ALTER TABLE groups ADD COLUMN classroom TEXT;
ALTER TABLE groups ADD COLUMN name TEXT;
ALTER TABLE groups ADD COLUMN code TEXT;

-- Backfill existing rows from their unique id so name/code are non-null and
-- code is unique before the constraints are applied.
UPDATE groups
SET
  name = COALESCE(name, 'Grup ' || left(id::text, 4)),
  code = COALESCE(code, 'G-' || left(replace(id::text, '-', ''), 8));

ALTER TABLE groups ALTER COLUMN name SET NOT NULL;
ALTER TABLE groups ALTER COLUMN code SET NOT NULL;
ALTER TABLE groups ADD CONSTRAINT groups_code_unique UNIQUE (code);
