## Context

The project has students, competencies, and per-group weighted assignments
(`group_competencies`, weights sum to 100, edited as an atomic set). There are no
grades and no final score. This change adds a grade per (student × assigned
competency), the derived weighted final score, the Avaluació matrix, the filled
group-average metric, and the weight-edit warning. Reused: `requireGroupRead` /
`requireGroupWrite`, module layering (SQL only in repositories, parameterized),
the transactional-repo pattern from `competencies`, the Avaluació tab placeholder
(hosted by `group-dashboard`), and the shared design-system pieces. The grading
rules are from `CLAUDE.md` / `project.md`. See `proposal.md` for scope.

## Goals / Non-Goals

**Goals:**
- Store grades (0–10, one decimal) per (student × assigned competency), scoped to
  the student's group.
- Compute the weighted final score as a derived value: precise raw, displayed
  rounded half-up, only when the student is fully graded.
- Edit grades in the Avaluació matrix with a per-cell immediate save; fill the
  group-average metric; warn on weight edits when grades exist.

**Non-Goals:**
- Real xlsx export, snapshots, Feedback (reserved).
- Storing/caching the final score; grade-change audit trail (not requested here).

## Decisions

### 1. `grades` table keyed by student × group_competency
Migration `0009_create_grades.sql`:
- `id uuid pk`, `student_id uuid NOT NULL REFERENCES students(id) ON DELETE
  CASCADE`, `group_competency_id uuid NOT NULL REFERENCES group_competencies(id)
  ON DELETE CASCADE`, `grade numeric(3,1) NOT NULL CHECK (grade BETWEEN 0 AND
  10)`, `UNIQUE (student_id, group_competency_id)`.
Keying on `group_competency_id` (not `competency_id`) ties a grade to *this
group's* assignment, so removing a competency from the group (which deletes the
`group_competencies` row) cascades its grades away, and the weight lives with the
assignment. `numeric(3,1)` + CHECK enforces the 0–10 one-decimal scale at the DB.
A grade's group is derived through `group_competencies.group_id`; the repository
always joins/filters by the group in the URL so a student or assignment from
another group is never touched (cross-group isolation, 404 on mismatch).

### 2. The final score is a pure, derived calculation — never stored
A standalone pure module `grades.calc.ts` computes the final from a student's
grades and the group's weights, so it is trivially and thoroughly unit-testable
with no DB:
- Input: the group's competencies with weights (summing to 100) and the
  student's grades keyed by competency.
- If **any** assigned competency has no grade → final is `null` (incomplete; no
  partial average).
- Else raw = Σ(grade_i × weight_i) / 100 (a precise number, one-decimal grades ×
  integer weights). The **displayed** value is `roundHalfUp(raw)` to an integer
  (`Math.floor(raw + 0.5)` on non-negative values → 7.4→7, 7.5→8). The API
  returns both the precise raw and the rounded display, plus the completeness
  flag, so the UI shows the badge only when complete.
Because it is derived on read, editing a weight (in the competencies set) changes
every final immediately with no stored recomputation — the reason the proposal
keeps finals underived. Alternative considered: store the final on a
students/grades column — rejected, it would need recompute-on-weight-change and
risks drift; deriving is simpler and always correct.

### 3. Group average = average of complete finals, rounded half-up
The dashboard "mitjana del grup" is the mean of the **rounded** final scores of
the students whose evaluation is complete (all competencies graded), itself
rounded half-up; if no student is complete, it is `null` → "—". Computed in the
same pure module (over each student's final) so it shares the rounding rule.
(Averaging the rounded finals matches what a teacher reads on screen; documented
so it is unambiguous.)

### 4. Endpoints: read the matrix, upsert one cell
- `GET /api/groups/[id]/competencies` already returns the group's competencies
  with weights (reused for the columns).
- `GET /api/groups/[id]/grades` (`requireGroupRead`) returns the matrix data:
  each student with their grades (by `group_competency_id`) and their computed
  final (raw + rounded + complete).
- `PUT /api/groups/[id]/grades` (`requireGroupWrite`) upserts a single cell:
  body `{ studentId, groupCompetencyId, grade }` (grade 0–10, one decimal), or a
  `DELETE`-style `{ grade: null }` to clear a cell. The service validates the
  scale and that the student + group_competency both belong to the group in the
  URL (else 404). Per-cell save keeps the matrix responsive and avoids the
  set-atomicity concern that weights had (grades are independent per cell; no
  cross-cell invariant like sum-to-100).
Alternative considered: a bulk matrix PUT — unnecessary; grades have no
cross-cell constraint, and per-cell save is simpler and snappier.

### 5. Avaluació matrix UI
A client `EvaluationMatrix` in the Avaluació tab: rows = students, columns = the
group's competencies (header shows the weight), plus a **Final** column. Cells
are numeric inputs (0–10, step 0.1) for a writer, each saving immediately on
change (optimistic; revert + plain-Catalan error on failure), read-only for
observers. The Final cell shows the rounded score with a soft grade badge only
when the student is complete, else empty. A student search filters rows; a
toolbar shows "N/total completes". On mobile the matrix is wide, so it scrolls
horizontally inside its own container (the documented last-resort fallback for
genuinely wide data — a per-student stacked card is a reasonable future
enhancement but a grid is the natural shape here). The reserved "Exportar xlsx"
placeholder stays.

### 6. Weight-edit warning when grades exist
`CompetenciesSection`'s save gains a guard: before persisting a weight change,
if the group already has any grades, show a confirm dialog warning that it will
change the whole group's final scores; proceed only on confirm. Whether grades
exist is provided to the section (a boolean from the page, or a lightweight
check). The existing atomic set-save is otherwise unchanged.

## Risks / Trade-offs

- **[Risk] Rounding wrong (half-up vs bankers')** → Mitigation: a single
  `roundHalfUp` in the pure module, unit-tested at boundaries (7.4, 7.5, 2.5,
  0.05 grade steps), used for both finals and the group average.
- **[Risk] Cross-group grade writes** → Mitigation: every read/write is filtered
  by the URL group through `group_competencies.group_id` and the student's
  `group_id`; a mismatch is a 404.
- **[Risk] `numeric` returned as string by `pg`** → Mitigation: the repository
  parses `grade` to a number when mapping rows; the calc module works in numbers.
- **[Risk] Per-cell saves race / stale UI** → Mitigation: optimistic local cell
  state with revert on error; finals recomputed client-side from local grades or
  refetched after save.
- **[Trade-off] Horizontal scroll for the matrix on mobile** → accepted as the
  documented fallback for genuinely wide grids; search narrows rows.

## Migration Plan

1. Add `0009_create_grades.sql` (table, FKs, check, unique); run `db:migrate`.
2. `grades.calc.ts` (pure: final per student, group average, `roundHalfUp`) with
   exhaustive unit tests.
3. `grades` module: types, schema (zod, Catalan), repository (group-scoped read
   of the matrix; upsert/clear a cell; a `groupHasGrades(groupId)` helper),
   service (validation + isolation + calc), tests.
4. Route handlers: `GET`/`PUT` grades with the per-group guards.
5. UI: `EvaluationMatrix` in the Avaluació tab; wire grades data + the group page
   passing competencies/students; fill the group-average metric via the calc.
6. Weight-edit warning in `CompetenciesSection` when the group has grades.
7. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test` (calc coverage is
   the priority), and `db:migrate` on a scratch DB.

Rollback: additive (new table, module, routes, matrix); revert = drop `grades`
and remove new files + the two small UI edits.

## Open Questions

- None outstanding. Grade scale (0–10, one decimal), rounding (half-up on
  display), all-graded gating, derived (unstored) finals, group-average
  definition, per-cell save, and the weight-edit warning are all confirmed.
