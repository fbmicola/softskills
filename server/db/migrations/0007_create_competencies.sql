-- Competencies (capacitats clau) live in a reusable catalog with a unique name.
-- A group assigns catalog competencies with a per-group weight; a group's
-- weights must sum to exactly 100% (enforced in the service, transactionally).
-- Deleting a group cascades its assignments; a catalog competency cannot be
-- deleted while it is still assigned to any group (ON DELETE RESTRICT).

CREATE TABLE competencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE group_competencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
  competency_id uuid NOT NULL REFERENCES competencies (id) ON DELETE RESTRICT,
  weight INT NOT NULL CHECK (weight BETWEEN 1 AND 100),
  UNIQUE (group_id, competency_id)
);

CREATE INDEX group_competencies_group_id_idx ON group_competencies (group_id);
CREATE INDEX group_competencies_competency_id_idx ON group_competencies (competency_id);
