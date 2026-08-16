-- A snapshot freezes a group's grades at a date (one per (group, date)). Each
-- snapshot_grades row is a self-contained historical copy: it keeps the catalog
-- competency identity (for restore matching, ON DELETE SET NULL) and the frozen
-- competency name (for display), plus the weight and grade of that moment.
-- Deleting a group or student cascades its snapshot data away.

CREATE TABLE group_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (group_id, snapshot_date)
);

CREATE TABLE snapshot_grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_id uuid NOT NULL REFERENCES group_snapshots (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  competency_id uuid REFERENCES competencies (id) ON DELETE SET NULL,
  competency_name TEXT NOT NULL,
  weight INT NOT NULL,
  grade NUMERIC(3, 1) NOT NULL
);

CREATE INDEX snapshot_grades_snapshot_id_idx ON snapshot_grades (snapshot_id);
CREATE INDEX snapshot_grades_student_id_idx ON snapshot_grades (student_id);
