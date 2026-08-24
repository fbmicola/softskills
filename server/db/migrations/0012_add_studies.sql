-- Estudis (course of study) catalog: the first slice of the academic-course
-- model. A group is optionally classified by study + level (nivell within
-- that study); both stay nullable so existing groups keep working — the
-- application layer requires them on create/edit going forward. A study
-- cannot be deleted while assigned to any group (ON DELETE RESTRICT),
-- mirroring the competencies catalog.

CREATE TABLE studies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  num_courses INT NOT NULL CHECK (num_courses >= 1)
);

ALTER TABLE groups ADD COLUMN study_id uuid REFERENCES studies (id) ON DELETE RESTRICT;
ALTER TABLE groups ADD COLUMN level INT;

CREATE INDEX groups_study_id_idx ON groups (study_id);
