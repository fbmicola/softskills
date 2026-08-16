## Context

`EvaluationMatrix` (`app/(app)/groups/[id]/evaluation-matrix.tsx`) renders the
Avaluació grid as a single `<table>` wrapped in `overflow-x-auto`, so on narrow
screens a student's later competencies and the Final column require
horizontal scrolling. `SnapshotsPanel` (`app/(app)/groups/[id]/snapshots-panel.tsx`)
renders the read-only historical matrix with its own, separate `<table>` markup
(same visual shape, different data shape: `SnapshotView` columns are keyed by
name and its `final` is precomputed server-side, vs `MatrixData` columns keyed
by `groupCompetencyId` with `final` computed client-side via `finalScore()`).

CLAUDE.md already mandates a mobile card collapse for `DataTable`-based
screens; the matrix isn't a `DataTable` (it's a 2D grade grid, not a
list/CRUD table) so it never inherited that pattern and needs its own mobile
layout.

## Goals / Non-Goals

**Goals:**
- Below `md`, both the live matrix and the read-only snapshot matrix show one
  card per student instead of a horizontally-scrolling table.
- Preserve every existing behaviour exactly: immediate per-cell save
  (optimistic + revert + Catalan error), completeness-gated Final, student
  search, "N/total completes" indicator, observer read-only cells, and the
  snapshot view's read-only-for-everyone rule.
- Keep the `md`-and-up table rendering pixel-identical to today.
- Share enough rendering between the two card layouts that they can't drift
  apart silently.

**Non-Goals:**
- No sorting/pagination of the matrix (reserved for a future change).
- No change to grade calculation, save endpoints, or snapshot endpoints.
- No full unification of `MatrixData` and `SnapshotView` into one shape — that
  would be a larger, riskier refactor than a presentation-only change
  warrants.

## Decisions

- **Two small shared presentational primitives, not one shared mega-component.**
  Because `MatrixData` (editable) and `SnapshotView` (read-only, differently
  keyed) are structurally different, a single component that renders both
  from raw props would need to normalize them first — out of scope for a
  presentation-only change. Instead:
  - `components/final-score-badge.tsx` — extracts the existing inline
    "rounded final score, success/destructive tint, `—` when null" badge
    markup (currently duplicated in both the matrix table and the snapshot
    table) into one component: `<FinalScoreBadge score={final} />`. Both the
    table cell and the new mobile card use it, in both files.
  - `components/student-grade-card.tsx` — a tokenized card shell:
    `<StudentGradeCard name={...} rows={{ label, value }[]} final={ReactNode} />`.
    It owns the card border/radius/spacing and the "capacitat (pes%)" row
    layout; callers supply the row `value` node (an editable `<Input>` for
    the live matrix, plain text for the snapshot view) and the `final` node
    (a `<FinalScoreBadge>` or `—`).
  This keeps the two call sites visually identical without forcing their data
  layers together.
- **Breakpoint and structure**: reuse the same `md` breakpoint `DataTable`
  already uses. Each component renders both blocks unconditionally and toggles
  visibility with Tailwind (`className="grid gap-3 md:hidden"` for the cards,
  `className="hidden overflow-x-auto rounded-radius-lg border border-border md:block"`
  for the table) rather than a JS media-query check, matching `DataTable`'s
  existing approach and avoiding a hydration flash.
- **Card content order**: student name as the card header, then one row per
  competency ("nom (pes%)" as the row label, the grade input/value on the
  right), then the Final badge in its own row at the bottom, separated by a
  hairline top border — mirrors the table's left-to-right column order
  top-to-bottom.
- **Search and completeness indicator** stay above both blocks, unchanged —
  they already filter `matrix.rows`/apply to both renderings since the cards
  render from the same `filtered` array as the table.

## Risks / Trade-offs

- [Risk] The matrix and snapshot cards are still two call sites, not one
  component — a future tweak to one could be missed on the other. →
  Mitigation: both consume the same `StudentGradeCard`/`FinalScoreBadge`
  primitives for the parts that must look identical, so most visual drift is
  structurally prevented; only the cell content differs by design (editable
  vs read-only).
- [Risk] Rendering both the table and the card list (even though only one is
  visible via CSS) doubles DOM nodes for large groups. → Mitigation: groups
  are small (single classes of students), and this matches the precedent
  already accepted for `DataTable`'s card/table dual-render.

## Migration Plan

Not applicable — presentation-only, no data or API changes, no rollback
beyond a normal revert.
