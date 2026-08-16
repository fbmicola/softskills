## 1. Setup

- [x] 1.1 Add `exceljs` to `package.json` dependencies and install it.

## 2. Evaluation-export service (`server/modules/evaluation-export`)

- [x] 2.1 Create `evaluation-export.types.ts` (if needed) and
      `evaluation-export.service.ts` exposing `exportEvaluationXlsx(groupId: string): Promise<{ buffer: Buffer; filename: string }>`.
- [x] 2.2 In the service, fetch `getGroupById(groupId)` (for `code`) and
      `getMatrix(groupId)` (from `server/modules/grades/grades.service`) in
      parallel; throw `NotFoundError` if the group doesn't exist.
- [x] 2.3 Implement a pure, DB-free workbook-building function (e.g.
      `buildEvaluationWorkbook(group, matrix)`) using `exceljs`:
      - Header row: `Nom`, one column per `matrix.columns` formatted as
        `"<name> (<weight>%)"`, then `Nota`.
      - One row per `matrix.rows`: full name, each grade cell (`0.0` number
        format) or blank when absent, and `final.rounded` or blank per the
        completeness rule (`final !== null`).
      - Loose column auto-sizing (wider Nom column).
- [x] 2.4 Implement filename generation: `avaluacio-[codi-grup]-[data].xlsx`,
      slugifying the group `code` to filename-safe characters (fallback to the
      group's `id` if slugifying empties it), `[data]` = current date as
      `YYYY-MM-DD`.
- [x] 2.5 Wire `exportEvaluationXlsx` to call the pure builder + filename
      helper and return the buffer.

## 3. API endpoint

- [x] 3.1 Create `app/api/groups/[id]/evaluation/export/route.ts` with a `GET`
      handler: resolve session, `requireGroupRead(session?.user, id)`, call
      `exportEvaluationXlsx(id)`, and return a `NextResponse` with the xlsx
      `Content-Type`
      (`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`),
      `Content-Disposition: attachment; filename="<filename>"`, and
      `Cache-Control: private, no-store`.
- [x] 3.2 Route errors through the existing `errorToResponse` helper so a
      missing/unauthorized group responds consistently with other endpoints.

## 4. UI: Avaluació toolbar

- [x] 4.1 In `app/(app)/groups/[id]/evaluation-matrix.tsx`, replace the
      `canWrite`-gated disabled "Exportar xlsx" `Button` with an always-shown
      control (any reader — admin/tutor/observer) linking to
      `/api/groups/[id]/evaluation/export`, styled the same as the existing
      button (e.g. `<a>` with button classes, or `asChild` on the `Button`).
      Remove the `disabled`/`aria-disabled`/"Aviat" `title`.

## 5. Tests

- [x] 5.1 Unit-test the pure workbook builder: header text (name + weight%),
      blank vs. populated grade cells, Nota blank/complete cases, and the
      empty-group / no-competencies edge cases (mirrors
      `grades.calc.test.ts`'s style of pure-function testing).
- [x] 5.2 Unit-test filename generation: normal code, code needing
      slugification, and the empty-after-slugify fallback to group id.
- [x] 5.3 Service test for `evaluation-export.service.ts` mocking
      `groups.service` and `grades.service` (pattern like
      `grades.service.test.ts`'s `vi.mock`), covering the not-found case.
- [x] 5.4 Route-level check (or service-level authorization test) confirming
      an observer can export and a user without any role on the group is
      denied. (Covered by the existing generic `requireGroupRead` tests in
      `auth.guards.test.ts`, which the route calls directly with no extra
      logic of its own.)

## 6. Verification

- [x] 6.1 Run `npm run test` and confirm all tests pass. (169/169; a pre-existing
      flaky argon2-timing test in `auth.service.test.ts` was confirmed
      unrelated and passes in isolation.)
- [x] 6.2 Run `npm run lint`. (clean)
- [ ] 6.3 Manually verify: export as admin, tutor, and observer from a real
      group; open the downloaded file and confirm headers, blanks, and Nota
      values match the on-screen Avaluació matrix.
