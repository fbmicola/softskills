## Why

Groups have no notion of which *estudi* (course of study, e.g. ESO, BAT, CFGM
A) they belong to or which *nivell* (course number within that estudi) they
are. This is the first slice of the academic-course model: an admin-managed
catalog of estudis, and groups classified by estudi + nivell. No promotion
logic yet — that is a later increment once the full academic-course model is
designed.

## What Changes

- New `studies` table: a catalog of estudis, each with a unique `name` and
  `num_courses` (the number of nivells the estudi has, e.g. ESO=4, BAT=2).
- Admin-only CRUD screen for the studies catalog ("Estudis"), reusing the
  shared `DataTable` + modal + `ConfirmDialog` pattern (same as capacitats).
- Deleting a study that is assigned to any group is blocked (`ON DELETE
  RESTRICT` + a Catalan `ConflictError`, same treatment as the competencies
  catalog).
- Groups gain `study_id` (FK → `studies`, `ON DELETE RESTRICT`) and `level`
  (integer). Both columns are nullable at the DB level so existing groups
  keep working, but the group form and service require both on create/edit.
- Validation: `level` must be between 1 and the selected study's
  `num_courses` — a group cannot have a nivell higher than its estudi's
  number of cursos. Error messages in Catalan.
- Group form gains an estudi selector (from the catalog) and a nivell
  selector limited to `1..num_courses` of the selected estudi.
- Groups list and group header display estudi + nivell.
- **BREAKING**: none (existing groups remain valid with `study_id`/`level`
  unset; only new creates/edits require them).

## Capabilities

### New Capabilities
- `studies`: admin-only catalog of estudis (CRUD, unique name, num_courses,
  delete-restrict when assigned to a group).

### Modified Capabilities
- `groups`: "Admin can create, edit, and delete groups" gains required
  `study_id` + `level` on create/edit, with the 1..num_courses range
  validation.

## Impact

- New migration `0012_add_studies.sql`: creates `studies`; adds nullable
  `study_id` (FK, `ON DELETE RESTRICT`) and `level` to `groups`.
- New module `server/modules/studies/` (repository, service, schema, types)
  mirroring `server/modules/competencies/`.
- `server/modules/groups/*`: schema/service gain `study_id` + `level`
  validation; repository selects/joins study data for listing and detail.
- New admin route(s) under `app/api/studies` (or equivalent) + UI screen
  under the admin section, plus a new "Estudis" sidebar entry.
- Group create/edit form, groups list, and group dashboard header updated to
  show/select estudi + nivell.
- Out of scope: promotion / tancament de curs, the full academic-course
  model, and course-scoped photos — later increments.
