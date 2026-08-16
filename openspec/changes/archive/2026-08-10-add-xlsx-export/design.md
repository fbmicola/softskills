## Context

The Avaluació tab (`app/(app)/groups/[id]/evaluation-matrix.tsx`) already
renders the grade matrix from `getMatrix(groupId)`
(`server/modules/grades/grades.service.ts`), which returns
`{ columns, rows, completeCount, totalCount }` — columns carry
`{ groupCompetencyId, name, weight }`, rows carry
`{ studentId, firstName, lastName, grades: Record<groupCompetencyId, number>, final: FinalScore | null }`,
and `FinalScore` is `{ raw, rounded }`. The toolbar's "Exportar xlsx" button is
currently rendered only `{canWrite && ...}`, `disabled`, with a static "Aviat"
tooltip. There is no existing binary-download endpoint pattern for xlsx, but
the student-photo route (`app/api/groups/[id]/students/[studentId]/photo/route.ts`)
already shows the shape for a binary response: `requireGroupRead`/`requireGroupWrite`
guard → service call → `new NextResponse(bytes, { headers: { "Content-Type": ... } })`.

## Goals / Non-Goals

**Goals:**
- Turn "Exportar xlsx" into a working download of the group's current
  Avaluació matrix, matching what's on screen cell for cell.
- Reuse `grades.service.getMatrix` as the single source of truth for matrix
  data and the final-score rule — no parallel query or recomputation.
- Keep xlsx formatting minimal and mechanical (header row + data rows); this
  is a data export, not a styled report.

**Non-Goals:**
- No column/row styling beyond what's needed for readability (no colors,
  fonts, or the grade-badge visuals from the UI).
- No async/queued generation — the matrix is small (one class group), so
  generation is synchronous within the request.
- No other export format (CSV, PDF) and no Feedback-tab work.

## Decisions

### Library: `exceljs`
`exceljs` is a maintained, pure-JS `.xlsx` writer with a simple worksheet API
(`addRow`, cell number formats) and no native/binary dependencies — it fits a
Windows/Node server without build-toolchain concerns. Alternative considered:
`xlsx` (SheetJS community edition) — dropped because its npm-published builds
lag behind security fixes and it's oriented around parsing as much as writing;
`exceljs` is a better fit for pure "generate and stream a workbook" server use.

### New module: `server/modules/evaluation-export`
A thin module — `evaluation-export.service.ts` (+ types file if needed) — that:
1. Calls `getGroupById(groupId)` (for `code`) and `getMatrix(groupId)` (grades
   module) in parallel.
2. Builds an `exceljs.Workbook`/`Worksheet` from that data (pure, DB-free
   formatting logic, unit-testable without a database — mirrors how
   `grades.calc.ts` is kept DB-free and thoroughly tested).
3. Returns `{ buffer: Buffer, filename: string }` to the route handler.

No new repository: this module has no SQL of its own, only composition of the
two existing services' outputs, so it does not need a `.repository.ts`.

### Endpoint: `GET /api/groups/[id]/evaluation/export`
A GET (not POST) because it's a pure read with no side effects, consistent
with `requireGroupRead`, and lets the browser trigger the download via a plain
link/navigation instead of a fetch+blob dance. Route:
`app/api/groups/[id]/evaluation/export/route.ts`.

```
const session = await getServerSession(authOptions);
const { id } = await params;
await requireGroupRead(session?.user, id);
const { buffer, filename } = await exportEvaluationXlsx(id);
return new NextResponse(new Uint8Array(buffer), {
  status: 200,
  headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "private, no-store",
  },
});
```

If the group doesn't exist, `requireGroupRead` / `getGroupById` already
produce the standard not-found handling used elsewhere (`errorToResponse`).

### Sheet contents and formatting
- One worksheet. Header row: `Nom`, one column per assigned competency as
  `"<name> (<weight>%)"` (weight is already an integer 1–100, no decimal
  formatting needed), then `Nota`.
- One data row per student, ordered the same as the on-screen matrix
  (`getMatrix`'s row order — currently insertion/name order from the
  repository; the export makes no independent ordering decision).
- Grade cells: the raw grade (0–10, one decimal) formatted with a `0.0` number
  format when present; `null`/absent → blank cell (never `0` or a dash).
- `Nota` cell: `final.rounded` when `final !== null` (the same completeness
  rule as the UI's Final column — every assigned competency graded); blank
  otherwise. No badge/color, just the integer.
- Column widths auto-sized loosely (name column wider) for out-of-the-box
  readability; no other styling.

### Filename
`avaluacio-[codi-grup]-[data].xlsx`, e.g. `avaluacio-2A-2026-08-09.xlsx`.
- `[data]` = current server date, `YYYY-MM-DD` (matches the project's date
  convention elsewhere, e.g. snapshot dates).
- `[codi-grup]` = the group's `code`, **slugified** for filename safety: lower
  the ASCII path, replace any run of characters outside `[a-z0-9-]` with `-`,
  trim leading/trailing `-` (group `code` is free-text per `groups.schema.ts`
  — no charset is enforced at creation, so raw values could contain spaces,
  slashes, or quotes that break a `Content-Disposition` header or a saved
  filename). Ambiguity flagged in Open Questions below if a slugified code
  could collapse to empty.

### UI change: toolbar button
`evaluation-matrix.tsx`'s button gate changes from `canWrite` to the read
access already implied by having reached the page (`requireGroupRead` gates
the whole dashboard — see `group-dashboard` spec), i.e. the button is simply
always shown, `disabled`/`"aviat"` state removed. Implementation: a plain
anchor (`<a href="/api/groups/[id]/evaluation/export">`) styled as the
existing `Button`, so the browser handles the download/`Content-Disposition`
natively — no client-side fetch/blob/error-toast plumbing needed for a
same-origin authenticated GET.

## Risks / Trade-offs

- **[Risk]** A group with zero students or zero competencies produces a
  workbook with only a header row (or just `Nom`/`Nota`, no competency
  columns) → **Mitigation**: this is the correct, honest reflection of the
  on-screen matrix in that state; no special-casing needed, but a spec
  scenario should cover it explicitly so it isn't misread as a bug.
- **[Risk]** `exceljs` workbook generation happens synchronously in the
  request for however many students/competencies exist → **Mitigation**: group
  sizes are classroom-scale (tens of students, single-digit competencies), so
  this is negligible; no streaming/background job needed.
- **[Trade-off]** Using a plain `<a href>` instead of fetch+blob means a
  failure (e.g. session expired) surfaces as a browser-rendered error page/
  download of an error body rather than an in-app Catalan toast → accepted for
  now, consistent with how the photo endpoint is also a direct `<img src>`/
  link rather than a fetch; can be revisited if it proves confusing in
  practice.

## Open Questions

- None blocking; if a group's `code` slugifies to an empty string (e.g. a code
  made entirely of symbols), fall back to the group's `id` in the filename —
  flagged for the tasks/implementation to handle defensively rather than
  producing `avaluacio--2026-08-09.xlsx`.
