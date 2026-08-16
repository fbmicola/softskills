## 1. Database

- [x] 1.1 Add `server/db/migrations/0009_create_grades.sql`: `grades` table with
      `id`, `student_id` (FK → students ON DELETE CASCADE), `group_competency_id`
      (FK → group_competencies ON DELETE CASCADE), `grade numeric(3,1) NOT NULL
      CHECK (grade BETWEEN 0 AND 10)`, and `UNIQUE (student_id,
      group_competency_id)`; index on `student_id`
- [x] 1.2 Run `npm run db:migrate` on a scratch DB; confirm the table, FKs,
      check, and unique constraints exist

## 2. Pure calculation module (heavily tested)

- [x] 2.1 `grades.calc.ts`: `roundHalfUp(n)`; `finalScore(weights, gradesByComp)`
      returning `{ raw: number, rounded: number, complete: boolean }` or a null
      final when any assigned competency is ungraded (no partial average);
      `groupAverage(finals)` = mean of complete finals rounded half-up, or null
- [x] 2.2 `grades.calc.test.ts`: exhaustive unit tests — half-up boundaries
      (7.4→7, 7.5→8, 2.5→3), weighted sum correctness, all-graded gating
      (partial → null), empty group, weight-change reflected, and group-average
      (average of complete finals, null when none complete)

## 3. Grades module

- [x] 3.1 `grades.types.ts`: `StudentGrades` / matrix row types (grades by
      `group_competency_id`, plus the computed final)
- [x] 3.2 `grades.schema.ts`: zod for a cell upsert (`studentId`,
      `groupCompetencyId`, `grade` 0–10 one decimal, or null to clear); Catalan
      messages
- [x] 3.3 `grades.repository.ts`: group-scoped SQL — read the group's grades
      (joined via `group_competencies`), `upsertGrade` / `clearGrade` (validated
      the student + assignment belong to the group), `groupHasGrades(groupId)`;
      parse `numeric` to number on read
- [x] 3.4 `grades.service.ts`: `getMatrix(groupId)` (students × competencies +
      computed finals via the calc module), `setGrade` / `clearGrade` with scale
      validation and group isolation (NotFound on mismatch)
- [x] 3.5 `grades.service.test.ts` / `grades.repository.test.ts`: scale
      rejection, per-group isolation (wrong group → not found), upsert/clear,
      cascade on competency/student removal

## 4. API

- [x] 4.1 `app/api/groups/[id]/grades/route.ts`: `GET` (matrix) with
      `requireGroupRead`; `PUT` (upsert/clear one cell) with `requireGroupWrite`;
      zod parse → plain-text errors

## 5. Avaluació matrix UI

- [x] 5.1 Build `EvaluationMatrix` (client): rows = students, columns = the
      group's competencies (weight in the header) + Final; editable numeric cells
      (0–10, step 0.1) for writers with an immediate per-cell PUT (optimistic;
      revert + plain-Catalan error on failure); read-only for observers
- [x] 5.2 Final column shows the rounded score with a soft grade badge only when
      the student is complete, empty otherwise; student search filters rows; a
      "N/total completes" indicator in the toolbar; horizontal scroll fallback on
      narrow screens; keep the reserved "Exportar xlsx" placeholder
- [x] 5.3 Render `EvaluationMatrix` in the Avaluació tab; the group page passes
      students, the group's competencies, and the grade matrix data

## 6. Group-average metric + weight-edit warning

- [x] 6.1 Fill the dashboard "mitjana del grup" metric using the calc module
      (average of complete finals, rounded; "—" when none complete)
- [x] 6.2 `competencies-section.tsx`: when the group has grades, show an in-app
      confirmation warning that saving weights changes the whole group's final
      scores before applying (no warning when there are no grades)

## 7. Verification

- [x] 7.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass (calc coverage is the priority — rounding, gating, average)
- [x] 7.2 Manually verify at phone/tablet/desktop widths: enter grades per cell
      (immediate save); final appears only when fully graded and rounds half-up;
      the group average matches; observers read-only; editing weights with grades
      warns first
