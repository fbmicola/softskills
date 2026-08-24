## Context

Groups currently have no relation to an academic course structure: no estudi
(ESO, BAT, CFGM A, …) and no nivell (course number within that estudi). This
change lays the first slice of the future academic-course model: a catalog
of estudis and group classification by estudi + nivell. It deliberately
excludes promotion, tancament de curs, and any course-scoped photo/versioning
concerns — those need their own design once this foundation exists.

The `studies` catalog mirrors the existing `competencies` catalog: a small,
admin-only, name-unique table referenced by `groups` with `ON DELETE
RESTRICT`, following the same "catalog + delete-restrict + Catalan
`ConflictError`" shape already proven in this codebase.

## Goals / Non-Goals

**Goals:**
- Admin CRUD for a `studies` catalog (`name` unique, `num_courses` ≥ 1).
- `groups.study_id` + `groups.level`, required on group create/edit, with
  `level` validated against the selected study's `num_courses`.
- Existing groups keep working with `study_id`/`level` unset (nullable
  columns) until an admin edits them.
- Studies + level surfaced in the groups list and the group dashboard
  header.

**Non-Goals:**
- No promotion / tancament de curs logic.
- No change to the full academic-course model (course years/terms) — this is
  a static catalog, not a "current course" concept.
- No course-scoped data (photos, snapshots) — unaffected by this change.
- No backfill of `study_id`/`level` on existing groups — an admin sets them
  manually, at their own pace, next time they edit a group.

## Decisions

- **Nullable FK/int on `groups`, required at the application layer.**
  Making `study_id`/`level` `NOT NULL` in the same migration would require a
  backfill decision (which estudi/level for every existing group?) that
  belongs to the admin, not to a migration script. Nullable columns + Zod
  validation on create/edit gets the constraint enforced going forward
  without inventing data. Once (a future change) most/all groups are
  classified, a follow-up migration can tighten the column to `NOT NULL`.

- **`ON DELETE RESTRICT` on `groups.study_id`, matching `group_competencies`.**
  Deleting a study that's in use would silently orphan the classification of
  every group using it. Restrict is the same choice already made for
  `group_competencies.competency_id`; the service catches the FK violation
  and raises a Catalan `ConflictError`, exactly like competencies.

- **`num_courses` lives on `studies`, not hardcoded per estudi name.**
  The number of nivells varies by estudi and the catalog is admin-editable
  (new estudis will be added over time, e.g. new CFGM branches), so it must
  be data, not an enum or constant map.

- **Level range validated in the service against the study's current
  `num_courses`, not cached on the group.** A group's valid level range is
  always the *current* value of its study's `num_courses` at write time,
  looked up fresh. If a study's `num_courses` is later reduced below a
  group's stored `level`, that's a pre-existing-data edge case out of scope
  here (mirrors how the codebase doesn't retroactively fix competency
  weights when a catalog entry changes) — flagged as an open question below,
  not solved now.

- **New `server/modules/studies/` module, structured like
  `server/modules/competencies/`.** Repository + service + schema + types +
  tests, admin-only (`requireAdmin`), no group-scoped authorization needed
  (unlike competencies, studies have no per-group weight/assignment row —
  it's a plain FK on `groups`).

- **UI: new "Estudis" admin screen + sidebar entry, reusing `DataTable` +
  modal + `ConfirmDialog`, following `app/(app)/admin/competencies`
  verbatim.** Group form gains a study `<Select>` and a level `<Select>`
  whose options are computed client-side from the chosen study's
  `num_courses` (1..N), disabled until a study is picked.

## Risks / Trade-offs

- [Existing groups have no estudi/level after this ships, so the groups
  list/header show an empty state for them] → Design the empty state as a
  neutral "—" rather than an error; admins classify groups opportunistically
  when they next edit them. No forced migration UI in this change.

- [A study's `num_courses` could be lowered below a level already used by
  some group, leaving that group's `level` out of range for future edits]
  → Not solved here; the group's stored `level` stays valid until that group
  is next edited, at which point the form's validation surfaces the
  mismatch and the tutor/admin must pick a level in range. See Open
  Questions.

- [`ON DELETE RESTRICT` blocks deleting a study in use, which could surprise
  an admin who expects to "clean up" an old estudi] → Same UX already
  accepted for competencies: the Catalan `ConflictError` message names the
  reason, consistent with existing conventions.

## Migration Plan

- Single forward migration `0012_add_studies.sql`:
  1. `CREATE TABLE studies (id uuid PK, name TEXT UNIQUE NOT NULL,
     num_courses INT NOT NULL CHECK (num_courses >= 1))`.
  2. `ALTER TABLE groups ADD COLUMN study_id uuid REFERENCES studies(id) ON
     DELETE RESTRICT` (nullable).
  3. `ALTER TABLE groups ADD COLUMN level INT` (nullable; range enforced in
     the service, not a DB `CHECK`, since the valid range depends on the
     referenced study's `num_courses` and Postgres `CHECK` constraints can't
     reference another table).
- No data migration/backfill; no rollback script needed beyond the standard
  "drop the migration's objects" convention already used in this repo (no
  down-migrations exist elsewhere, so none is added here).
- No feature flag: the group form's new required fields ship directly, since
  create/edit already requires other fields (tutor, code) and this follows
  the same UX.

## Open Questions

- If a study's `num_courses` is reduced below a level some group already
  holds, should the system proactively flag those groups (e.g. an admin
  warning banner), or is "surface on next edit" (current decision) enough?
  Deferred to when the full academic-course model (promotion, tancament) is
  designed, since that's when stale classifications matter most.
