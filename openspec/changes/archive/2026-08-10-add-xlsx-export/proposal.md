## Why

The Avaluació toolbar has a reserved "Exportar xlsx" action that today renders
as a disabled, inert placeholder (see `group-dashboard`). Tutors and observers
need to get the grade matrix out of the app — for grade-board meetings, backups,
or handing data to families — without re-typing it. This change makes that
button do the one thing it promises: download the group's current evaluation
matrix as a `.xlsx` file.

## What Changes

- Add a server endpoint that generates a `.xlsx` file of a group's Avaluació
  matrix — one row per student, columns Nom + one per assigned competency
  (header `"Nom (pes%)"`) + Nota (final score) — reusing the existing grades
  service/weighted-average calculation, not re-implementing it.
- Grade cells are the student's raw grade (0–10, one decimal) or empty; the
  Nota column is the rounded (half-up) final score, empty unless every
  assigned competency is graded — the same completeness rule as the on-screen
  matrix.
- The response is a binary `.xlsx` (correct xlsx `Content-Type`) with
  `Content-Disposition: attachment` and filename
  `avaluacio-[codi-grup]-[data].xlsx`.
- Authorization: export is read-only → `requireGroupRead`. Any user with read
  access to the group (admin, tutor, or observer) can export.
- **BREAKING** (UI behavior change, not an API break): "Exportar xlsx" becomes
  a real, enabled action instead of a disabled "aviat" placeholder, and — per
  the read-only authorization above — it must now also be **shown to
  observers**, who previously could not see this write-gated placeholder at
  all.
- New dependency: an xlsx-generation library (e.g. `exceljs`) for server-side
  file generation.

## Capabilities

### New Capabilities
- `evaluation-export`: server-side generation of the group's Avaluació matrix
  as a downloadable `.xlsx` file (endpoint, file contents/formatting, filename,
  authorization).

### Modified Capabilities
- `group-dashboard`: the Avaluació toolbar's "Exportar xlsx" action changes
  from a disabled write-gated placeholder to a functional, enabled action
  visible to anyone with group read access (admin, tutor, observer), wired to
  the `evaluation-export` endpoint.

## Impact

- **New**: an export endpoint under `app/api` (e.g.
  `app/api/groups/[id]/evaluation/export`), a `server/modules/evaluation-export`
  (or similar) service that maps grades-service output to xlsx rows, and its
  unit tests.
- **Modified**: the Avaluació toolbar component in the group dashboard (button
  wiring, visibility rule change from write-gated to read-gated).
- **Dependency**: adds `exceljs` (or equivalent) to `package.json`.
- **Out of scope**: the Feedback tab, and any other export format (PDF, CSV,
  etc.).
