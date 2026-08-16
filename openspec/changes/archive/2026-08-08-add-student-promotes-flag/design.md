## Context

`project.md` includes a `promotes` field on the student; it does not exist yet.
The `students` module already has: a `students` table (migration `0006`), a
`Student` type, a zod create/edit schema whose `updateStudentSchema` **requires**
`first_name`/`last_name`, a group-scoped repository, per-group-guarded endpoints
(`GET/POST /api/groups/[id]/students`, `GET/PATCH/DELETE
/api/groups/[id]/students/[studentId]`, plus a `/photo` sub-resource), and a
`StudentsManager` list rendered inside the group dashboard's Alumnes tab. This
change adds a `promotes` boolean the tutor sets at year end, toggleable per row.
Presentation + one column; the only new persistence is the column. See
`proposal.md`.

## Goals / Non-Goals

**Goals:**
- Add `promotes` (boolean, default false) to the student record end to end
  (DB, type, schema, repository, API, list UI).
- Let a group writer toggle `promotes` per row with an immediate save; observers
  see it read-only.

**Non-Goals:**
- The admin migration of promoted students between groups (later change).
- Grades, snapshots, or any other student field/behavior.

## Decisions

### 1. Column: `promotes boolean NOT NULL DEFAULT false`
Migration `0008_add_student_promotes.sql` adds the column with a default so all
existing rows become `false` without backfill. It is included in the repository
`STUDENT_COLUMNS` projection, insert, and update, and surfaced on the `Student`
domain type.

### 2. `promotes` is part of create/edit, optional and defaulting to false
Add `promotes` to the shared `studentFields` as an optional boolean defaulting to
`false` (`z.boolean().optional().default(false)`), so create and edit carry it
through unchanged. Existing forms that omit it keep the default. This keeps the
main create/edit path authoritative for the whole record.

### 3. A dedicated endpoint powers the per-row quick toggle
The per-row checkbox must save on its own without resending the whole student,
but `updateStudentSchema` requires `first_name`/`last_name`, so a partial `PATCH`
to the main student route is not appropriate. Add a focused sub-resource:
`PATCH /api/groups/[id]/students/[studentId]/promotes` with body
`{ promotes: boolean }`, guarded by `requireGroupWrite`, scoped by group +
student (a student of another group is a 404, like the rest of the module).
Reading `promotes` needs no new route — it is part of the student in the existing
`GET` list/detail (behind `requireGroupRead`). Alternative considered: relax the
main `PATCH` to accept partial updates — rejected, it would weaken the
create/edit contract (name required) for every field; a small dedicated endpoint
mirrors the existing `/photo` sub-resource pattern and keeps the toggle simple.

### 4. UI: a per-row checkbox with immediate, snappy save
In `StudentsManager`, add a "Promociona" column rendering a checkbox bound to the
row's `promotes`. When a writer toggles it, immediately `PATCH` the promotes
endpoint and reflect the change (optimistic local update; on failure revert and
show a plain-Catalan error). For observers (`!canWrite`) the checkbox is disabled
(read-only state visible, not changeable). On mobile card layout the checkbox
appears as the "Promociona" label + control like any other column. The create/
edit dialog MAY also include a promotes checkbox, but the primary interaction is
the per-row toggle for marking many students in one pass.

## Risks / Trade-offs

- **[Risk] A partial PATCH to the main route would fail name validation** →
  Mitigation: the dedicated `/promotes` endpoint accepts only `{ promotes }`.
- **[Risk] Optimistic toggle diverges from server on error** → Mitigation:
  revert the local state and surface a plain-Catalan error if the PATCH fails.
- **[Risk] Observers changing state** → Mitigation: the checkbox is disabled when
  `!canWrite`, and the endpoint enforces `requireGroupWrite` regardless of UI.
- **[Trade-off] A separate endpoint vs partial main PATCH** → one tiny route, but
  keeps the main create/edit contract intact and the toggle self-contained.

## Migration Plan

1. Add `0008_add_student_promotes.sql` (`promotes boolean NOT NULL DEFAULT
   false`); run `npm run db:migrate`.
2. Thread `promotes` through `students.types.ts`, `students.schema.ts`
   (optional, default false), and `students.repository.ts`
   (projection/insert/update); add a repository `setPromotes(groupId, studentId,
   promotes)` and a service `setStudentPromotes(...)`.
3. Add `PATCH /api/groups/[id]/students/[studentId]/promotes` (requireGroupWrite).
4. Add the per-row "Promociona" checkbox in `StudentsManager` (immediate PATCH,
   optimistic, read-only for observers).
5. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test`; add a service/repo
   test for `promotes` default and toggle.

Rollback: drop the column and revert the module/UI edits; additive change.

## Open Questions

- None — default `false`, dedicated toggle endpoint, per-row checkbox with
  observers read-only are all confirmed.
