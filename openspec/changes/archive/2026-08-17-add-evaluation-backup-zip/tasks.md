## 1. Dependency

- [x] 1.1 Add `jszip` to `package.json` dependencies and install it.

## 2. Backend: evaluation-backup module

- [x] 2.1 Create `server/modules/evaluation-backup/evaluation-backup.builder.ts`
      with a pure `buildBackupZipFilename(date = new Date()): string` helper
      producing `backup-avaluacions-[data].zip`, and a
      `buildBackupZipBuffer(entries: { buffer: Buffer; filename: string }[]): Promise<Buffer>`
      helper that writes each entry into a `jszip` instance (de-duplicating any
      colliding filenames by appending `-2`, `-3`, ...) and returns
      `zip.generateAsync({ type: "nodebuffer" })` as a `Buffer`.
- [x] 2.2 Create `server/modules/evaluation-backup/evaluation-backup.service.ts`
      with `buildEvaluationBackupZip(): Promise<{ buffer: Buffer; filename: string }>`:
      calls `listGroups()`, sequentially calls `exportEvaluationXlsx(group.id)` for
      each group, collects the `{ buffer, filename }` pairs, and delegates to the
      builder. Handles the zero-groups case (still produces a valid empty zip).
- [x] 2.3 Unit-test the builder (`evaluation-backup.builder.test.ts`): filename
      format, empty-entries zip is valid, and filename collision disambiguation.
- [x] 2.4 Unit-test the service (`evaluation-backup.service.test.ts`, mocking
      `listGroups` and `exportEvaluationXlsx`): calls export once per group,
      passes results to the builder, returns the builder's buffer/filename.

## 3. API route

- [x] 3.1 Create `app/api/admin/evaluation-backup/route.ts` with a `GET` handler:
      resolve the session, call `requireAdmin(session?.user)`, call
      `buildEvaluationBackupZip()`, return the buffer as `NextResponse` with
      `Content-Type: application/zip`,
      `Content-Disposition: attachment; filename="..."`, and
      `Cache-Control: private, no-store`, catching errors via
      `errorToResponse` (same pattern as the evaluation export route).
- [x] 3.2 Manually verify (or add an integration-style test) that a non-admin
      session gets a `403`/`401` and no zip body. Verified by inspection: the
      route follows the same `requireAdmin` → `errorToResponse` pattern as
      `app/api/groups/route.ts`, and `requireAdmin`'s 401/403 behavior is
      already covered by `server/modules/auth/auth.guards.test.ts`. No other
      API route in this codebase has its own dedicated route-level test, so
      none was added here either, for consistency.

## 4. UI: admin groups screen

- [x] 4.1 Add a "Descarrega còpia de seguretat" button to
      `app/(app)/admin/groups/groups-admin.tsx`, visible only when the current
      user is admin, near the existing header actions. (The whole admin groups
      page already redirects non-admins server-side, so the button is
      admin-only by construction.)
- [x] 4.2 Wire the button to download `GET /api/admin/evaluation-backup`
      (direct navigation/anchor or fetch-and-save-blob, matching how the
      existing per-group xlsx export is triggered in the group dashboard).

## 5. Verification

- [x] 5.1 Run `npm run test` and confirm all new and existing tests pass.
      (230 tests, all green; `tsc --noEmit` and `npm run lint` also clean.)
- [x] 5.2 Manually run the app, click the button as an admin, and confirm the
      downloaded zip contains one xlsx per group with correct names, including
      a group with no grades.
