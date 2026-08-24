## 1. Module scaffolding and types

- [x] 1.1 Create `server/modules/user-import/user-import.types.ts`: `ParsedRow`
      (`firstName, lastName, email, password: string`, all raw strings from
      the CSV), `ImportMode` (`"local" | "google"`), `SkipReason` (`"missing-name"
      | "invalid-email" | "missing-password" | "password-too-short" |
      "duplicate-in-file" | "duplicate-in-db"`), and `ImportSummary` (`created:
      number; skipped: { reason: SkipReason; count: number }[]; encodingWarning:
      boolean`).

## 2. Parser

- [x] 2.1 Create `server/modules/user-import/user-import.parser.ts`:
      `repairMojibake(text: string): string` (fixed replacement table for
      `Ã©→é`, `Ã³→ó`, `Ã±→ñ`, `Ã¨→è`, `Ã§→ç`, `Ã¼→ü`, uppercase counterparts,
      common smart-quote artifacts); `hasSuspiciousEncoding(text: string):
      boolean` (checks for leftover `Ã`/`â€` sequences after repair);
      `detectDelimiter(text: string): "," | ";"` (counts unquoted
      occurrences in the first non-empty line, comma wins ties);
      `parseCsv(text: string, delimiter: string): string[][]` (RFC4180-ish:
      quoted fields, `""` escapes a literal quote, quoted fields may contain
      the delimiter or newlines, strips a leading UTF-8 BOM, normalizes
      `\r\n`/`\r` to `\n` outside quotes); `parseUserImportRows(text: string):
      { rows: ParsedRow[]; encodingWarning: boolean }` (repairs mojibake,
      detects delimiter, parses, detects/skips a header row when row 0's
      3rd column has no `@`, maps each remaining row's first four columns
      to `ParsedRow`, ignoring further columns).
- [x] 2.2 Unit-test the parser: delimiter detection (comma file, semicolon
      file); quoted field with an embedded delimiter (`"C/ Mineta, 9"`) and
      an escaped quote (`""`); header row detected and skipped when present,
      and treated as data when absent; mojibake repair for each table entry;
      `hasSuspiciousEncoding` true/false cases; extra columns beyond the
      first four are ignored; BOM stripped; `\r\n` line endings handled.

## 3. Row validation

- [x] 3.1 Create `server/modules/user-import/user-import.schema.ts`:
      `validateImportRow(row: ParsedRow, mode: ImportMode): { ok: true; email:
      string; firstName: string; lastName: string; password?: string } | {
      ok: false; reason: SkipReason }` — checks non-empty first/last name,
      well-formed email (reuse `z.string().email()`), and in local mode a
      non-empty password with the same minimum length `createUserSchema`
      requires (8 chars, reusing/matching its message); in Google mode the
      password column is not read at all.
- [x] 3.2 Unit-test `validateImportRow`: valid local row; valid Google row
      (password column present but ignored); missing first/last name →
      `missing-name`; malformed email → `invalid-email`; empty password in
      local mode → `missing-password`; password under 8 chars in local mode
      → `password-too-short`.

## 4. Service

- [x] 4.1 Create `server/modules/user-import/user-import.service.ts`:
      `importUsers(text: string, mode: ImportMode): Promise<ImportSummary>`
      — parses via `parseUserImportRows`, pre-fetches all existing user
      emails via `listUsers()` into a lowercase `Set`, then for each row:
      validate (3.1); on failure bump the matching skip counter and
      continue; on success check the email against the known-emails set
      (case-insensitive) for `duplicate-in-file`/`duplicate-in-db` skip
      first; otherwise call `createUser({ email, firstName, lastName,
      loginMethod: mode, isAdmin: false, password: mode === "local" ?
      validated.password : undefined })`, catching a `ConflictError` as a
      final `duplicate-in-db` safety net; add the email to the known set and
      increment `created` on success. Returns the aggregated
      `ImportSummary` including the parser's `encodingWarning`.
- [x] 4.2 Unit-test the service (mocking `users.service.listUsers` and
      `users.service.createUser`): creates a user per valid row with the
      right `loginMethod`/`isAdmin: false`/password-or-undefined per mode;
      dedupes two same-email rows within the file (first created, second
      skipped as `duplicate-in-file`); skips a row whose email already
      exists in the pre-fetched set (`duplicate-in-db`); local mode with an
      empty password is skipped as `missing-password` without calling
      `createUser`; Google mode never passes a password to `createUser`
      even when the row's Password column has a value; a `ConflictError`
      thrown by `createUser` (race safety net) is caught and counted as
      `duplicate-in-db`, not a fatal error; summary counts and
      `encodingWarning` are correctly aggregated.

## 5. API route

- [x] 5.1 Create `app/api/admin/users/import/route.ts` with a `POST`
      handler: `requireAdmin(session?.user)`, read `request.formData()`,
      require a `file` field (`ValidationError` if missing, matching
      `student-import`'s route convention) and a `mode` field validated as
      `"local" | "google"`, read the file as UTF-8 text (`file.text()`),
      call `importUsers(text, mode)`, return the summary as JSON;
      `errorToResponse` on failure.

## 6. UI: users-admin import dialog

- [x] 6.1 Add an "Importa des d'ieduca" button to
      `app/(app)/admin/users/users-admin.tsx`'s toolbar (admin-only screen,
      no extra gating needed) that opens an `EditDialog` mirroring
      `students-manager.tsx`'s import dialog: a file input
      (`accept=".csv"`), a mode choice between "Importa com a usuaris
      locals" and "Importa com a usuaris de Google", and submit/cancel
      actions.
- [x] 6.2 On submit, POST a `FormData` (`file` + `mode`) to
      `/api/admin/users/import`; on success render the returned summary
      (created count, skipped counts with reasons in Catalan, encoding
      warning if present) in the dialog and `router.refresh()` the users
      list; on failure show a plain-Catalan error, matching
      `students-manager.tsx`'s import error handling.
- [x] 6.3 Progress and summary visibility (large files can take a while):
      while the import request is in flight, the submit button shows
      "Important…" and is disabled, a "no tanquis aquesta finestra" hint is
      shown, and the dialog cannot be closed (`Tancar` disabled,
      `onOpenChange` ignored) until the request settles. On success, the
      summary renders in a prominent, clearly visible bordered/tinted box
      (not a plain paragraph) so it isn't missed after a long import.

## 7. Verification

- [x] 7.1 Run `npm run test` and confirm all new and existing tests pass.
      (350 tests, all green.)
- [x] 7.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 7.3 Manually run the app as admin with the real `usuaris.csv` (117
      users): import once in Google mode and confirm counts/`login_method`;
      re-import the same file (any mode) and confirm every row is now
      skipped as duplicate; try Local mode with a file containing a row
      with an empty Password column and confirm it's skipped and reported;
      confirm a non-admin cannot reach the endpoint.
