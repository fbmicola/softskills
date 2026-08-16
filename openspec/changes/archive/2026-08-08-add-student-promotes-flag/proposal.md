## Why

At the end of the year a tutor records, per student, whether the student
**promotes** (promociona / passes to the next year). `project.md` includes a
`promotes` field on the student, but it does not exist yet. This change adds that
flag to the student record and lets a tutor set it quickly from the students
list.

## What Changes

- **New `students.promotes` column** (migration): a boolean, `NOT NULL DEFAULT
  false`, on the `students` table.
- **Module + API**: include `promotes` in the `Student` type, the zod schema
  (optional on create/edit, defaulting to `false`), and the repository
  insert/update; expose it on the existing student endpoints. Setting it requires
  `requireGroupWrite` (admin or the group's tutor); reading it requires
  `requireGroupRead`.
- **UI**: in the Alumnes tab of the group dashboard, a per-row **checkbox** in
  the students list that a writer can toggle directly, saving immediately via
  `PATCH`, so a tutor can mark the promoting students in one pass. Editable for
  those with group-write; observers see the state read-only (cannot change it).
  Errors shown as plain Catalan text.

**Out of scope**: the admin feature to migrate a group's promoted students into
another group (a later change). No grades, snapshots, or other student fields.

## Capabilities

### Modified Capabilities
- `students`: the student record gains a `promotes` boolean (default false),
  settable by a group writer and read-only for observers, plus the quick
  per-row toggle in the students list. Existing student requirements are
  otherwise unchanged.

## Impact

- **New**: `server/db/migrations/0008_add_student_promotes.sql` — adds
  `promotes boolean NOT NULL DEFAULT false` to `students`.
- **Modified**: `server/modules/students/*` — `students.types.ts` (add
  `promotes`), `students.schema.ts` (optional `promotes`, default false),
  `students.repository.ts` (select/insert/update `promotes`); the existing
  create/edit endpoints carry it through (per-group guards unchanged).
- **Modified**: `app/(app)/groups/[id]/students-manager.tsx` — a per-row
  promotes checkbox with an immediate `PATCH`, gated on `canWrite` (read-only
  for observers).
- **Reused, unchanged**: `requireGroupRead` / `requireGroupWrite`, the shared
  `DataTable` / dialogs.
- **No impact** on other modules, auth, or existing migrations.
