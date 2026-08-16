## Why

A group's page (`app/(app)/groups/[id]`) currently just stacks two sections
(students, then competencies). `CLAUDE.md` specifies a richer **group
dashboard**: a header, an always-visible summary metrics strip, and full-width
tabs (Alumnes, Capacitats, Avaluació, Feedback) with Avaluació as the default.
This change reorganizes the page into that dashboard so the upcoming grade
matrix, snapshot, export, and feedback features have their place ready. It is
structure and presentation only — no new domain logic, no migration.

## What Changes

- **Group header**: name, code, classroom, and tutor, plus a reserved header
  action **"Guardar avaluació actual"** (the group snapshot) rendered as a
  **disabled placeholder** with an "aviat" hint — never labelled "foto".
- **Summary metrics strip** (always visible): number of students, number of
  competencies, weight status (100% shown in green, otherwise the not-balanced
  warning), and the group average. All computed from existing data; any metric
  without data yet (e.g. the average, since grades don't exist) renders empty
  ("—") — nothing is invented.
- **Full-width tabs** below the strip:
  - **Alumnes** — the existing students section, moved in unchanged.
  - **Capacitats** — the existing competencies/weights section, moved in
    unchanged.
  - **Avaluació** — the **default/opening tab**; an empty placeholder container
    ready to host the students × competencies grade matrix (a later change),
    with a reserved **"Exportar xlsx"** disabled placeholder in its toolbar.
  - **Feedback** — a reserved tab showing an "aviat" state, no functionality.
- **Authorization unchanged**: the page stays under `requireGroupRead`; write
  affordances remain gated on `requireGroupWrite` (observers read-only). No
  guard changes.

**Out of scope**: the grade matrix and final score, the `promotes` field, real
xlsx export, and the Feedback functionality — each in its own later change. The
reserved buttons are inert placeholders here, not working actions.

## Capabilities

### New Capabilities
- `group-dashboard`: the composition of the per-group page — header (with the
  reserved snapshot action), the summary metrics strip, and the full-width tab
  set (Alumnes, Capacitats, Avaluació default, Feedback reserved) — into which
  the existing students and competencies sections plug. It defines the layout
  and the empty/placeholder states, not new domain behavior.

### Modified Capabilities
<!-- None. The students and competencies sections keep their existing spec
     contracts; they are relocated into the dashboard tabs without behavioral
     change. Authorization guards are unchanged. -->

## Impact

- **Modified**: `app/(app)/groups/[id]/page.tsx` — composes the header, metrics
  strip, and tabs; passes the already-loaded students, competencies, and
  `canWrite` into the relevant tabs; computes the summary metrics from existing
  data (students count, competencies count, weight sum/status; average left
  empty).
- **New**: dashboard presentation pieces (e.g. a header with the reserved
  action, a metrics strip, a tabs shell, and Avaluació/Feedback placeholder
  panels) under the group page folder or `components/` as tokenized primitives.
- **New (maybe)**: a shadcn `Tabs` primitive under `components/ui/` if not
  already present, styled via tokens.
- **Reused, unchanged**: `StudentsManager`, `CompetenciesSection`, the shell,
  tokens, `DataTable`/dialogs, and the guards.
- **No impact** on the data model, migrations, server modules, or auth.
