## Why

On narrow screens the Avaluació grade matrix (and the read-only snapshot view
that reuses its shape) forces horizontal scrolling to reach a student's later
competencies and the Final column, which is the exact pattern CLAUDE.md's
mobile data-table rule already forbids for `DataTable` screens. The matrix
isn't a `DataTable`, so it never inherited the mobile card collapse and still
needs it addressed on its own.

## What Changes

- Below the `md` breakpoint, `EvaluationMatrix` renders one card per student
  instead of the table: the student's name as the card header, one row per
  competency showing "nom de la capacitat (pes%): nota" with the existing
  editable/read-only grade input, and the student's Final score at the bottom
  of the card.
- At `md` and above, the existing table is unchanged.
- All existing behaviour is preserved as-is, just re-laid-out on mobile:
  immediate per-cell save (optimistic, with revert + plain-Catalan error on
  failure), the completeness rule (Final only once every competency is
  graded), student search, the "N/total completes" indicator, and read-only
  cells for observers.
- The read-only snapshot/history matrix gets the same mobile card treatment,
  via whatever sharing approach design.md settles on (shared
  rendering/sub-component vs. mirroring the same layout in both places).
- Presentation-only: no API, schema, or grade-calculation changes.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `grades`: the "The Avaluació tab shows an editable grade matrix" requirement
  is updated so its small-screens clause specifies the per-student card
  layout (header, capacitat rows, Final) instead of the current vague
  "usable on small screens" wording.
- `snapshots`: the "Snapshots are browsable by date and viewed read-only"
  requirement gets a minor addition noting the historical matrix view also
  uses the per-student card layout on small screens.

## Impact

- `app/(app)/groups/[id]/evaluation-matrix.tsx` — add the mobile card layout.
- `app/(app)/groups/[id]/snapshots-panel.tsx` — apply the same mobile layout
  to the read-only snapshot table (directly or via a shared piece, per
  design.md).
- No new dependencies, no API routes, no database changes.
