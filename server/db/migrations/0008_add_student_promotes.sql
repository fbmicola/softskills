-- The tutor records, per student, whether the student promotes to the next year
-- (promociona). Defaults to false so all existing rows are non-promoting.

ALTER TABLE students ADD COLUMN promotes BOOLEAN NOT NULL DEFAULT false;
