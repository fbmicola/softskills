-- A grade is one value (0–10, one decimal) per (student × assigned competency of
-- their group). Keyed on group_competency_id so a grade is tied to this group's
-- assignment: removing the competency from the group, or deleting the student or
-- group, cascades the grades away. The final score is derived (not stored).

CREATE TABLE grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES students (id) ON DELETE CASCADE,
  group_competency_id uuid NOT NULL REFERENCES group_competencies (id) ON DELETE CASCADE,
  grade NUMERIC(3, 1) NOT NULL CHECK (grade BETWEEN 0 AND 10),
  UNIQUE (student_id, group_competency_id)
);

CREATE INDEX grades_student_id_idx ON grades (student_id);
CREATE INDEX grades_group_competency_id_idx ON grades (group_competency_id);
