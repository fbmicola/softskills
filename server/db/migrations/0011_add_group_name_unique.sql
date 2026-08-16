-- Enforces uniqueness on groups.name, mirroring the existing groups.code
-- constraint. Any pre-existing duplicate name is disambiguated with a
-- suffix derived from the row's own id before the constraint is applied, so
-- the migration never fails regardless of current data.

WITH duplicates AS (
  SELECT id, name,
         row_number() OVER (PARTITION BY name ORDER BY id) AS rn
  FROM groups
)
UPDATE groups
SET name = groups.name || ' (' || left(replace(duplicates.id::text, '-', ''), 8) || ')'
FROM duplicates
WHERE groups.id = duplicates.id
  AND duplicates.rn > 1;

ALTER TABLE groups ADD CONSTRAINT groups_name_unique UNIQUE (name);
