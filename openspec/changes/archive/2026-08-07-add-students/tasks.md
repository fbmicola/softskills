## 1. Database

- [x] 1.1 Add `server/db/migrations/0006_create_students.sql`: `students` table
      with `id uuid pk`, `group_id uuid NOT NULL REFERENCES groups(id) ON DELETE
      CASCADE`, `first_name`/`last_name` `NOT NULL`, nullable `email`,
      `birth_date date`, `locality`, `postal_address`, `photo bytea`,
      `photo_mime text`, an index on `group_id`, and a `CHECK` keeping
      `photo`/`photo_mime` both null or both non-null
- [x] 1.2 Run `npm run db:migrate` against a scratch DB and confirm the table +
      cascade FK are created

## 2. Students module

- [x] 2.1 `students.types.ts`: `Student` domain type (fields + `hasPhoto`) and a
      `StudentPhoto` type (`bytes` + `mime`); no raw DB rows leaked upward
- [x] 2.2 `students.schema.ts`: zod create/edit schemas with Catalan messages
      (first/last required; email/birth_date/locality/postal_address optional)
- [x] 2.3 `students.repository.ts`: parameterized, group-scoped SQL —
      `listByGroup`, `getInGroup`, `create`, `update`, `delete` (all keyed by
      `group_id`), a `hasPhoto` projection (never selecting the bytes in
      list/get), plus `getPhoto` / `setPhoto` / `clearPhoto`
- [x] 2.4 `students.service.ts`: create/edit/delete + `getStudents`, and a
      `validatePhoto` helper enforcing JPEG/PNG by magic bytes and the 2 MB cap,
      rejecting with plain Catalan messages
- [x] 2.5 `students.service.test.ts` + `students.repository.test.ts`: cover
      photo validation (format via magic bytes, size), required-field rejection,
      email non-uniqueness, and cross-group isolation (student of another group
      is not found)

## 3. Students API (per-group authorization)

- [x] 3.1 `app/api/groups/[id]/students/route.ts`: `GET` (list) guarded by
      `requireGroupRead(session, id)`, `POST` (create) guarded by
      `requireGroupWrite(session, id)`; zod parse → plain-text error
- [x] 3.2 `app/api/groups/[id]/students/[studentId]/route.ts`: `GET` (read) with
      `requireGroupRead`, `PATCH`/`DELETE` with `requireGroupWrite`; verify the
      student belongs to `id` (else 404)
- [x] 3.3 `app/api/groups/[id]/students/[studentId]/photo/route.ts`: `POST`
      (multipart upload, `requireGroupWrite`, validated), `GET` (bytes with
      stored mime, `requireGroupRead`), `DELETE` (clear, `requireGroupWrite`)

## 4. Accessible-groups lookup (groups capability)

- [x] 4.1 `groups.repository.ts`: add `listGroupsForUser(userId)` — a single
      parameterized query returning the deduplicated group summaries where the
      user is tutor or observer
- [x] 4.2 `groups.service.ts`: expose `getGroupsForUser(userId)`; add a
      repository/service test (tutor ∪ observer dedup, empty when no roles,
      excludes groups with no role)

## 5. Group page + students list UI

- [x] 5.1 Add `app/(app)/groups/[id]/page.tsx`: server-check `requireGroupRead`,
      load the group header + students, and compute whether the session has
      group-write to gate write affordances
- [x] 5.2 Build the students `DataTable` (live search, header row, accent zebra,
      mobile card layout, icon row actions) reusing the shared primitive
- [x] 5.3 Create/edit `EditDialog` form with the student fields + photo upload
      (preview, replace, remove); errors shown as plain Catalan text
- [x] 5.4 Delete via `ConfirmDialog`; observers get a read-only list (no
      create/edit/delete affordances)
- [x] 5.5 Add a "veure alumnes" icon-button row action to `groups-admin.tsx`
      (same lucide icon set, `aria-label` + `title`) linking to
      `app/(app)/groups/[id]`, so admins reach a group's students without a deep
      link

## 6. "Els meus grups" sidebar entry (app-shell capability)

- [x] 6.1 Add a permission-aware "els meus grups" entry in `components/shell/*`
      that renders `getGroupsForUser(session.userId)`, each item linking to
      `app/(app)/groups/[id]`; hidden when the user has no group roles

## 7. Verification

- [x] 7.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm
      all pass (service logic, authorization, photo validation, groups lookup)
- [x] 7.2 Manually verify at phone/tablet/desktop widths: as admin/tutor create,
      edit, photograph, and delete a student; as observer confirm read-only; and
      confirm the "els meus grups" entry lists only the session's groups and
      links to each group page
