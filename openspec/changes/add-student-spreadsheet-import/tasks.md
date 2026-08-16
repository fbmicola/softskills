## 1. Dependency and module scaffolding

- [x] 1.1 Add `node-html-parser` to `package.json` dependencies and install.
- [x] 1.2 Create `server/modules/student-import/` with
      `student-import.types.ts` (`ImportSummary { added, skipped, ignored }`,
      `ParsedRow`), `student-import.schema.ts`, `student-import.parser.ts`,
      and `student-import.service.ts`.

## 2. Parser

- [x] 2.1 Implement `parseIedukaRoster(html: string): ParsedRow[]` in
      `student-import.parser.ts`: locate the header row by scanning cells for
      trimmed text `Nom complet` and `Correu electrònic`; throw
      `ValidationError` with a clear Catalan message if either header cell is
      not found.
- [x] 2.2 For each subsequent row, read the two located columns; split
      `Nom complet` on the first comma, trim both sides → `lastName` /
      `firstName`; read `Correu electrònic` trimmed (may be empty).
- [x] 2.3 Add unit tests for the parser: standard row, header found regardless
      of column order/extra columns, missing header rejected, empty email
      cell, empty/unparseable name cell.

## 3. Service (add-only import logic)

- [x] 3.1 Implement `importStudents(groupId: string, html: string):
      Promise<ImportSummary>` in `student-import.service.ts`: call the
      parser, fetch the group's existing students via
      `students.repository.listByGroup`, build a lowercased email set.
- [x] 3.2 For each parsed row: if name is missing/unparseable, count as
      ignored and continue; if email is non-empty and already in the set
      (existing or already-inserted-this-run), count as skipped; otherwise
      insert via `students.repository.create` and add its lowercased email
      to the set, count as added.
- [x] 3.3 Add unit tests for the service: mocks `students.repository` —
      covers added/skipped/ignored counts, within-file duplicate emails,
      empty-email rows always inserted, existing students never
      updated/deleted.

## 4. API route

- [x] 4.1 Create `app/api/groups/[id]/students/import/route.ts` with a `POST`
      handler: `requireGroupWrite`, read `request.formData()`, extract the
      uploaded `File`, read as UTF-8 text, call `importStudents`, return the
      `ImportSummary` as JSON (200); map thrown errors via the existing
      `errorToResponse`.
- [x] 4.2 Add a route test (or service-level coverage) confirming
      `requireGroupWrite` denies observers and sessions without a role on the
      group. (Already covered generically by
      `server/modules/auth/auth.guards.test.ts`, which the route's guard call
      reuses directly; no other route in the codebase carries its own
      duplicate auth test, so none was added here.)

## 5. UI

- [x] 5.1 Add an "Importa alumnes" button to the Alumnes tab, shown only when
      the session has group-write access on that group (same gating as the
      existing create/edit/delete affordances).
- [x] 5.2 Add a dialog with a file input that submits to the import route,
      then displays the Catalan summary ("S'han afegit X alumnes. Se n'han
      omès Y perquè el correu ja existia. Z files no s'han pogut importar.")
      and refetches the students list on success.
- [x] 5.3 Surface a rejected file's Catalan error message (e.g. missing
      header) inline in the dialog rather than as a raw error.

## 6. Verification

- [x] 6.1 Run `npm run test` and confirm all new and existing tests pass.
- [x] 6.2 Manually verify importing a sample iEduca-style HTML `.xls` file
      into a group via the Alumnes tab, including the add-only/duplicate-skip
      behavior on a second import of the same file.
