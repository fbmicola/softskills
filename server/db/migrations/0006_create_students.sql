-- Students belong to exactly one group. Deleting a group cascades to its
-- students (and, via future FKs, to everything those students own). The photo
-- is optional and stored in the database as bytea together with its image type;
-- a CHECK keeps the two photo columns consistent (both null or both non-null).

CREATE TABLE students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT,
  birth_date DATE,
  locality TEXT,
  postal_address TEXT,
  photo BYTEA,
  photo_mime TEXT,
  CONSTRAINT students_photo_consistent CHECK (
    (photo IS NULL AND photo_mime IS NULL)
    OR (photo IS NOT NULL AND photo_mime IS NOT NULL)
  )
);

-- Students are always queried by group.
CREATE INDEX students_group_id_idx ON students (group_id);
