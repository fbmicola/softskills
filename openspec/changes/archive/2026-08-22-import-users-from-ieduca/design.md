## Context

`student-import` already establishes the shape of a "bulk import" module in
this codebase (`.parser.ts` pure/DB-free, `.schema.ts` pure row validation,
`.service.ts` orchestrating add-only inserts with a Catalan summary,
`.types.ts`) and an admin-only mirror already exists for group-write access
(`requireGroupWrite`). `users.service.createUser` already does everything a
single imported row needs — `createUserSchema.parse`, a duplicate-email
check (`ConflictError`), and argon2 hashing when a password is supplied — so
this module's job is almost entirely: parse the CSV, validate/dedupe rows,
and call `createUser` once per surviving row, translating its failures into
skip reasons instead of aborting.

## Goals / Non-Goals

**Goals:**
- A real CSV parser (quoted fields, embedded delimiters like
  `"C/ Mineta, 9"`) with automatic delimiter detection (comma vs
  semicolon), since both a Google-Sheets-resaved CSV and iEduca's raw export
  need to work unmodified.
- Defensive double-encoding mojibake repair (`Ã©→é` etc.), with a summary
  warning when suspicious byte patterns remain after repair.
- A single global mode (local vs Google) for the whole file — no per-row
  mode field exists in the source data, and mixing modes in one file isn't
  a real use case here.
- Add-only semantics identical in spirit to `student-import`: never update
  or delete, dedupe within the file and against the DB, one Catalan summary.
- Reuse `createUser` as the single write path — no parallel insert logic
  that could drift from what the interactive "create user" form does.

**Non-Goals:**
- No downloadable template — the format is whatever iEduca/Google Workspace
  exports today.
- No `codi_docent` import, no role/group assignment, no forced
  password-reset-on-first-login.
- No update path — an existing email is always skipped, never merged.
- No new npm dependency for CSV parsing.

## Decisions

- **Hand-rolled CSV parser, not a library.** The file is small (~100s of
  rows), fields are simple (names, emails, an address column that may
  contain commas), and this project already prefers zero new dependencies
  for bounded, testable parsing logic (mirrors the Postmark gateway's choice
  of raw `fetch` over an SDK). `parseCsv(text: string): string[][]` — RFC4180
  -ish: fields may be quoted with `"`, a doubled `""` inside a quoted field
  is a literal `"`, and quoted fields may contain the delimiter or newlines.
  Rows are split respecting quotes (an unquoted newline ends a row; a
  newline inside quotes doesn't).
- **Delimiter detection**: count top-level (unquoted) commas vs semicolons
  in the first non-empty line; whichever is more frequent wins, defaulting
  to comma on a tie (Google Sheets' own CSV export default). Detected once
  for the whole file, not per line — a single file has one consistent
  delimiter.
- **Header row detection by heuristic, not by exact name lookup** (unlike
  `student-import`'s name-based header search, which works because iEduca's
  HTML export always has a fixed Catalan header). Google Workspace's CSV
  export always ships a header row (`First Name,Last Name,Email
  Address,Password,...`), but a user who re-saves from Sheets could in
  theory strip it. Detection: if the row at index 0's 3rd column (Email
  Address position) does not contain `@`, treat row 0 as a header and skip
  it; otherwise treat row 0 as data. This is a pragmatic heuristic (an
  email always contains `@`; a header cell like `"Email Address"` never
  does), not a strict format requirement — documented as a scenario in the
  spec.
- **Mojibake repair**: a small fixed table of the common UTF-8-decoded-as-
  Latin-1-then-re-encoded byte sequences (`Ã©`→`é`, `Ã³`→`ó`, `Ã±`→`ñ`,
  `Ã¨`→`è`, `Ã§`→`ç`, `Ã¼`→`ü`, and their uppercase counterparts, plus `â€™`→
  `’`-style smart-quote artifacts) applied as literal string replacements
  across the whole decoded text before parsing. After repair, if a `Ã` or
  `â€` sequence still remains anywhere in the parsed rows, the summary
  includes an encoding warning — a best-effort repair, not a guarantee, so
  the admin is told to double-check rather than silently trusting the
  output.
- **Row validation happens before calling `createUser`**, in
  `user-import.schema.ts`, producing one of: `{ ok: true, row }` or `{ ok:
  false, reason }` with reasons `"missing-name" | "invalid-email" |
  "missing-password" | "password-too-short" | "duplicate-in-file" |
  "duplicate-in-db"`. This mirrors `student-import`'s `validateParsedRow`
  pure-function pattern and means `createUser`'s own `ConflictError` is a
  safety net (a same-request race), not the primary dedupe mechanism — the
  service pre-fetches all existing emails once (`listUsers()`, same pattern
  as `student-import`'s `listByGroup` pre-fetch) and checks against that set
  before ever calling `createUser`, so almost all duplicates are caught
  before the DB round-trip. `password-too-short` reuses
  `createUserSchema`'s own 8-character minimum so a local-mode row that
  would fail `createUser`'s own validation is caught with a clear, specific
  reason instead of a generic thrown error.
- **Service loop**: for each parsed row, in order: validate (schema above);
  on failure, bump the matching skip counter and continue; on success, call
  `createUser({ email, firstName, lastName, loginMethod: mode, isAdmin:
  false, password: mode === "local" ? row.password : undefined })`, catch
  a `ConflictError` from it as a final `duplicate-in-db` safety net, and
  add the email to the in-memory known-set on success so later rows in the
  same file see it too (identical to `student-import`'s `knownEmails.add`).
- **UI**: mirrors `students-manager.tsx`'s import dialog exactly — an
  `EditDialog` with a file input (`accept=".csv"`), a mode choice (two
  radio-style options or a `Switch`-style toggle, matching this app's
  existing form idioms), a submit that POSTs `FormData` (`file` +
  `mode`) to `/api/admin/users/import`, and a summary rendered from the
  JSON response, all on the users-admin screen (`app/(app)/admin/users/`).

## Risks / Trade-offs

- **[Risk]** A hand-rolled CSV parser can miss an edge case a mature library
  would handle (e.g. unusual line endings, BOM). → **Mitigation**: strip a
  leading UTF-8 BOM if present before parsing; normalize `\r\n`/`\r` to `\n`
  before row-splitting outside of quotes; thoroughly unit-tested against
  both delimiter styles and quoted fields with embedded commas, matching
  the real shapes this file will contain.
- **[Risk]** The header-detection heuristic (no `@` in column 3 ⇒ header)
  could misfire on a genuinely headerless file whose first real row has a
  malformed/missing email. → **Mitigation**: acceptable — that row would be
  skipped as `invalid-email` either way (whether misread as a header row
  and silently dropped, or read as data and rejected), so the practical
  outcome is the same: no bad row is ever imported as a user.
- **[Risk]** Mojibake repair is a fixed replacement table, not a general
  decoder — an encoding issue outside the common Ã-family patterns won't be
  fixed. → **Mitigation**: the "still looks suspicious" warning exists
  precisely for this gap — it tells the admin to check rather than
  pretending the repair is exhaustive.
- **[Trade-off]** Calling `createUser` per row (its own `.parse`, a
  `findUserByEmail` query, then an insert) is less efficient than a single
  bulk `INSERT ... SELECT`. → **Mitigation**: explicitly the point — reusing
  the exact same validated, hashed, duplicate-checked path as the
  interactive "create user" form is worth more than raw throughput for a
  few-hundred-row, admin-triggered, infrequent operation.

## Migration Plan

Additive only: new module, new endpoint, new UI dialog. No schema changes —
`users`/`user_preferences` untouched. Nothing to roll back beyond reverting
the change.

## Open Questions

None outstanding — delimiter detection, header heuristic, mojibake repair
scope, and the per-row validate-then-`createUser` flow are settled above.
