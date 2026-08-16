## Why

Everything so far — groups, students, competencies, per-group weights — exists to
support the one thing the product is for: grading students against the capacitats
clau and producing a final score. That final piece does not exist yet. This
change adds per-competency grades and the weighted final score, filling the
reserved Avaluació tab (and the group-average metric), and completes the grading
domain `CLAUDE.md` / `project.md` specify.

## What Changes

- **New `grades` table** (migration): one grade per (student × assigned
  competency of their group). Columns: `student_id` (FK → `students`, `ON DELETE
  CASCADE`), `group_competency_id` (FK → `group_competencies`, `ON DELETE
  CASCADE`), `grade numeric(3,1)` with `CHECK (grade BETWEEN 0 AND 10)` (0–10,
  one decimal), and `UNIQUE (student_id, group_competency_id)`.
- **Final-score calculation (core, heavily unit-tested)**:
  - Final = Σ(grade_i × weight_i) over the group's competencies (weights sum to
    100). The raw value is kept precise; it is **displayed rounded to an integer
    half-up** (7.4 → 7, 7.5 → 8).
  - It is computed **only when every assigned competency of the student is
    graded**; if any is missing, there is **no final score** (shown empty). No
    partial averages.
  - The final score is **derived** (computed on read, never stored), so editing
    a weight is reflected immediately with no stored recomputation.
- **Group average metric filled**: the dashboard's "mitjana del grup" becomes the
  average of the final scores of the students who have a **complete** evaluation
  (all competencies graded), displayed rounded half-up like a final score; if no
  student is complete yet, it stays "—" (nothing invented).
- **Evaluació matrix UI**: in the Avaluació tab, a matrix with rows = students,
  columns = the group's competencies (weight shown in the header) + a **Final**
  column. Cells are editable (0–10, one decimal) for a group writer with an
  immediate per-cell save; the final shows with a soft grade badge only when the
  student is fully graded. Student search, mobile-usable layout, plain-Catalan
  errors, and a "N/total completes" indicator in the toolbar.
- **Weight-edit warning**: in the Capacitats section, when the group already has
  grades, saving a weight change SHALL warn — before confirming — that it changes
  the whole group's final scores.
- **Authorization (per group)**: entering/editing grades → `requireGroupWrite`
  (admin or the group's tutor); viewing → `requireGroupRead`; observers
  read-only.

**Out of scope**: real xlsx export (the button stays a reserved placeholder),
snapshots ("Guardar avaluació actual"), and the Feedback tab.

## Capabilities

### New Capabilities
- `grades`: per-competency grades (0–10, one decimal), the derived weighted
  final score (rounded half-up on display, computed only when fully graded), the
  per-group authorization, and the Avaluació matrix with per-cell immediate save.

### Modified Capabilities
- `competencies`: saving a group's weights when grades already exist SHALL warn
  that it changes the whole group's final scores before it is confirmed.
- `group-dashboard`: the "mitjana del grup" metric is defined as the average of
  the final scores of students with a complete evaluation (rounded half-up), or
  "—" when none is complete.

## Impact

- **New**: `server/db/migrations/0009_create_grades.sql` — the `grades` table.
- **New**: `server/modules/grades/*` — repository (group-scoped grade
  upsert/read), a **pure calculation module** for the weighted final + rounding,
  service, types, schema (zod, Catalan), and thorough tests of the calculation
  (rounding half-up, all-graded gating, weight changes).
- **New**: `app/api/groups/[id]/grades/**` route handlers (read the matrix,
  upsert a single cell) with the per-group guards.
- **Modified**: the Avaluació tab (`group-dashboard.tsx` / a new matrix
  component) to render/edit the matrix; the group page passes grades data; the
  group-average metric computed from finals.
- **Modified**: `competencies-section.tsx` — a confirm/warning step when saving
  weights and the group has grades.
- **Reused, unchanged**: `requireGroupRead` / `requireGroupWrite`, students and
  `group_competencies` tables, the shared design-system pieces.
- **No impact** on users, auth, or existing migrations.
