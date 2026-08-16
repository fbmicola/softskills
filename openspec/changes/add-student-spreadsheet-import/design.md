## Context

Students are currently created one at a time through the students module
(`server/modules/students/`), whose service validates fields via
`students.schema.ts` and inserts via `students.repository.ts::create`. The
iEduca roster export is misleadingly named: it carries a `.xls` extension but
its content is an HTML `<table>`, not a binary OOXML/BIFF file — `exceljs`
(already a dependency, used for the xlsx *export* feature) cannot read it.
There is currently no HTML-parsing dependency in the project.

## Goals / Non-Goals

**Goals:**
- Parse the iEduca HTML export reliably by column *name* (header lookup), not
  position, so the file's column order or extra columns don't break import.
- Reuse the existing student creation path (repository `create`) so imported
  rows go through the same shape as manually created students.
- Make the add-only, per-group-email-dedup rule enforceable in one pass
  without N+1 queries for a roster-sized file (tens to low hundreds of rows).
- Produce one clear Catalan summary line, never a partial or silent failure.

**Non-Goals:**
- No parsing of any iEduca column beyond `Nom complet` and
  `Correu electrònic`.
- No update/overwrite of existing students, no deletion, no fuzzy/duplicate
  matching beyond an exact, case-sensitive-per-existing-behavior email match
  scoped to the target group (mirrors how `email` is already treated
  elsewhere: not unique, plain equality).
- No background job / async processing — the roster sizes involved (a class)
  are small enough for a synchronous request.
- No import of users/tutors (only students).

## Decisions

- **New module `server/modules/student-import/`** rather than folding this
  into `students/`: the parsing + add-only-import orchestration is a
  distinct concern from student CRUD, and keeping it separate avoids growing
  `students.service.ts` with file-parsing logic. It depends on the
  `students` module's repository `create` function and types, following the
  existing pattern of modules composing each other (e.g. `groups.service.ts`
  depends on `users.service.ts`).
  - `student-import.schema.ts`: validates a single parsed row (first/last
    name required after the split, email optional-and-validated) — reuses
    the same field rules as `students.schema.ts` by importing its
    `optionalEmail`-equivalent logic rather than duplicating it (extract the
    email/name primitives to a small shared internal helper if needed, or
    call the existing `createStudentSchema` per row).
  - `student-import.parser.ts`: pure function `parseIedukaRoster(html:
    string) => { rows: ParsedRow[] }` — locates the header row by scanning
    `<th>`/`<td>` cell text for `Nom complet` and `Correu electrònic`
    (trimmed, exact match), records their column indices, then reads every
    subsequent `<tr>`'s cells at those indices. Throws a `ValidationError`
    with a Catalan message if the header cells aren't found. Splits `Nom
    complet` on the *first* comma, trims both sides.
  - `student-import.service.ts`: `importStudents(groupId, html) =>
    ImportSummary` — calls the parser, fetches the group's existing student
    emails once (`listByGroup` already returns `email`), builds a `Set` of
    lowercased existing emails for the skip check, then for each parsed row:
    validates it (schema), skips if empty-required-field (counts as
    ignored/error), skips if email present and already in the set (counts as
    skipped), otherwise calls `students.repository.create` and adds the new
    email to the in-memory set (so duplicate emails *within the uploaded
    file itself* are also caught after the first insert). Returns
    `{ added, skipped, ignored }` counts.
- **Email comparison is case-insensitive on the local part is out of scope**:
  compare trimmed, lower-cased email strings for the duplicate check only
  (matching common practice for email dedup) while storing the value exactly
  as parsed (trimmed) — this only affects the skip decision, not what gets
  stored, avoiding a data-shape change to `students`.
- **HTML parsing dependency: add `node-html-parser`.** Alternatives
  considered:
  - Hand-rolled regex table scraping — rejected: HTML is irregular enough
    (attributes, nested spans, whitespace) that a regex approach is fragile
    and would need to reinvent tag/attribute parsing.
  - `cheerio` — a heavier, jQuery-like API pulling in more surface area than
    needed for "find header cells, iterate rows."
  - `node-html-parser` — small, dependency-light, simple `querySelectorAll`
    style API sufficient for table/row/cell traversal; used server-side only
    (parsing happens inside the API route/service, never shipped to the
    client bundle).
- **Route**: `POST /api/groups/[id]/students/import`, mirroring the existing
  `photo` route's shape (`requireGroupWrite`, `request.formData()`, a `File`
  field). Reads the file as UTF-8 text (iEduca exports are HTML text, not
  binary) and passes it to the service. Returns the `ImportSummary` as JSON
  (200) for the client to render as the Catalan summary text; a bad/missing
  header throws `ValidationError` → existing `errorToResponse` mapping.
- **UI**: an "Importa alumnes" button in the Alumnes tab (visible only when
  the session has group-write access, consistent with the existing
  create/edit/delete affordances), opening a small dialog with a file input
  and, after a successful call, printing the Catalan summary
  ("S'han afegit X alumnes. Se n'han omès Y perquè el correu ja existia. Z
  files no s'han pogut importar."), then refetching the students list.

## Risks / Trade-offs

- [iEduca changes its export's header wording or structure] → Mitigation:
  the parser fails closed with a clear Catalan message rather than silently
  importing garbage; no attempt to guess columns positionally.
- [A row has a valid email that collides with another *new* row in the same
  upload, not just existing students] → Mitigation: the in-memory email set
  is updated after each successful insert within the same import call, so
  within-file duplicates also collapse to "first one wins, rest skipped."
- [Large file / many rows processed synchronously] → Accepted: roster files
  are class-sized (tens to low hundreds of rows); no pagination/async needed
  at this scale.
- [New dependency `node-html-parser`] → Mitigation: small, widely used,
  server-only usage (not bundled to the client), scoped to one parser file.

## Open Questions

- None blocking implementation; `node-html-parser` is the working choice but
  can be swapped for `cheerio` later without changing the service/route
  contract if it proves insufficient.
