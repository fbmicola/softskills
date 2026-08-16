## 1. Shared presentational primitives

- [x] 1.1 Create `components/final-score-badge.tsx` exporting
      `FinalScoreBadge({ score })`, extracting the existing rounded
      success/destructive badge (and the `—` empty state) currently
      duplicated inline in `evaluation-matrix.tsx` and `snapshots-panel.tsx`.
- [x] 1.2 Create `components/student-grade-card.tsx` exporting
      `StudentGradeCard({ name, rows, final })`, a tokenized card shell:
      header with `name`, one row per `{ label, value }` entry, and a
      bottom row for `final`, using existing spacing/radius/border tokens.

## 2. Live Avaluació matrix (evaluation-matrix.tsx)

- [x] 2.1 Wrap the existing table in
      `className="hidden overflow-x-auto rounded-radius-lg border border-border md:block"`
      so it only shows at `md` and up, unchanged otherwise.
- [x] 2.2 Add a `className="grid gap-3 md:hidden"` block below `md` that maps
      `filtered` to `StudentGradeCard`s: name from `firstName`/`lastName`,
      one row per `matrix.columns` entry labelled `"{col.name} ({col.weight}%)"`
      with the same editable `<Input>` (or read-only for observers) as the
      table cell — reusing `onCellChange`/`saveCell`/`grades` state as-is.
- [x] 2.3 Use `<FinalScoreBadge score={finalFor(row.studentId)} />` for both
      the table's Final cell and the card's final row.
- [x] 2.4 Verify search, the "N/total completes" indicator, save/revert/error
      behavior, and observer read-only cells all behave identically in the
      card layout (manual check, no logic changes expected).

## 3. Read-only snapshot matrix (snapshots-panel.tsx)

- [x] 3.1 Wrap the existing snapshot table in the same
      `hidden ... md:block` treatment as 2.1.
- [x] 3.2 Add the equivalent `md:hidden` card block using `StudentGradeCard`,
      built from `view.rows`/`view.columns` (columns keyed by `name`), with
      plain-text grade values (no input, fully read-only).
- [x] 3.3 Use `<FinalScoreBadge score={row.final} />` for both the table's
      Final cell and the card's final row.

## 4. Verification

- [x] 4.1 `npm run test` passes.
- [x] 4.2 `npm run lint` and typecheck pass.
- [x] 4.3 Manually verify at a mobile width: Avaluació tab shows cards, no
      horizontal scroll; a writer can edit and save a cell from a card; an
      observer sees read-only cards; opening a snapshot on mobile shows
      read-only cards with the same layout.
- [x] 4.4 Manually verify at `md`+ width: both the Avaluació tab and an open
      snapshot still render as the original tables, unchanged.
