## Why

Tutors currently must create each student one by one. Groups are typically
populated from a class roster exported by iEduca (the school's management
system), so letting a tutor or admin import that file directly into a group
saves a lot of repetitive manual entry.

## What Changes

- Add an "Importa alumnes" action on the group page's Alumnes tab, visible
  only to a group writer (admin or the group's tutor), gated by
  `requireGroupWrite`.
- Accept the iEduca roster export: a file with a `.xls` extension whose
  actual content is an HTML table (not a binary Excel file). The system SHALL
  parse it as HTML, not attempt to open it as a binary spreadsheet.
- Locate the header row by column name, not by fixed position — the columns
  needed are `Nom complet` and `Correu electrònic`; every other column is
  ignored.
- For each data row under the header:
  - `Correu electrònic` → `students.email` (MAY be empty).
  - `Nom complet` arrives as `"Cognoms , Nom"` (a space before the comma):
    split on the first comma, trim both sides — the part before becomes
    `last_name`, the part after becomes `first_name`.
- Import is **add-only**: never overwrites and never deletes existing
  students. For each parsed row, if a student with the same `email` already
  exists in the target group, that row is skipped; only rows whose email is
  new to the group are inserted. Deletion remains a manual, separate action.
- After import, show a single Catalan summary: number of students added,
  number skipped because the email already existed in the group, and number
  of rows ignored/errored (e.g. missing a required name).
- Reject a file missing the expected header cells (`Nom complet` /
  `Correu electrònic`) with a clear Catalan message, importing nothing.

## Capabilities

### New Capabilities
- `student-import`: parses an iEduca HTML roster export and add-only-imports
  its rows as students into a group, subject to `requireGroupWrite`,
  producing a Catalan summary of added/skipped/ignored rows.

### Modified Capabilities
(none — the Alumnes tab already hosts "the students management section"
generically per the `group-dashboard` spec, and student creation still goes
through the existing `students` insert path with no requirement changes)

## Impact

- New `server/modules/student-import/` module (repository reuses the
  existing students repository's insert path; a service for parsing +
  add-only logic; a schema for the parsed row shape).
- New API route under the group's students area (e.g.
  `POST /api/groups/[id]/students/import`), authorized via the existing
  `requireGroupWrite` guard.
- New UI: an "Importa alumnes" button + file picker + result summary in the
  Alumnes tab of the group dashboard, reusing existing dialog/toast patterns.
- Possible new small server-side dependency for HTML-table parsing (choice
  to be settled in design.md — e.g. a lightweight HTML parser vs. a small
  hand-rolled parser, since `exceljs` in the project only handles real binary
  Excel files, not this HTML-as-.xls format).
- Out of scope: importing users (tutors/admins), updating or overwriting
  existing students from the file, deleting students, and any iEduca column
  beyond `Nom complet` and `Correu electrònic`.
