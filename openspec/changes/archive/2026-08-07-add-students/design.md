## Context

The project has users, groups, and per-group roles, plus reusable auth guards
(`requireGroupRead` / `requireGroupWrite` in `server/modules/auth/auth.guards.ts`)
and a shared data-management UI (`DataTable` / `EditDialog` / `ConfirmDialog`).
It has **no student records yet**, **no per-group detail view** (groups are only
managed from the admin list at `app/(app)/admin/groups`, which is admin-only),
and **no binary/photo storage anywhere** — this change introduces the first
`bytea` column and the first route handlers that use the per-group guards
(existing group/user routes are all `requireAdmin`).

Constraints from `CLAUDE.md` / `project.md`: SQL only in repositories,
parameterized; authorization enforced server-side on every request, fail closed;
photos stored in the DB with size/format validation; hard delete with
confirmation and full cascade; student data belongs to **minors** (RGPD/LOPD),
so per-group isolation is mandatory on every query. See `proposal.md` for the
motivation and field list.

## Goals / Non-Goals

**Goals:**
- A `students` table scoped to one group via `group_id` (`NOT NULL`,
  `ON DELETE CASCADE`), with the fields from the proposal and an optional in-DB
  photo (`bytea` + mime).
- A `students` module (repository / service / types / schema / tests) enforcing
  per-group authorization: read for admin/tutor/observer, write for admin/tutor.
- Photo upload validated for size and real format (jpg/png); optional.
- A student-list + form UI inside a group view, reusing the shared primitives,
  with plain-Catalan errors.
- Hard delete with confirmation; deleting a student removes its photo now and
  (via cascade) its future grades/snapshots.

**Non-Goals:**
- Capacitats clau, competency weights, grades, snapshots (later changes).
- Editing a student's `group_id` (moving a student between groups) — a student
  is created within a group and stays there for this change.
- A full non-admin navigation redesign — this change adds only a minimal
  "els meus grups" sidebar entry (Decision 7), not a broader nav rework.
- Changing the `users` spec or the guard contracts (the `groups` spec gains one
  additive "list my groups" requirement; guards are reused unchanged).

## Decisions

### 1. `students` table shape and cascade
New table (migration `0006_create_students.sql`):
- `id uuid primary key default gen_random_uuid()`
- `group_id uuid NOT NULL REFERENCES groups(id) ON DELETE CASCADE`
- `first_name text NOT NULL`, `last_name text NOT NULL`
- `email text NULL`, `birth_date date NULL`, `locality text NULL`,
  `postal_address text NULL`
- `photo bytea NULL`, `photo_mime text NULL`
- index on `group_id` (students are always queried by group).

Only `first_name` and `last_name` are required (mirroring how `groups` treats
`classroom` as optional); the rest are nullable. `email` is **not** unique —
minors may lack or share an address, and uniqueness would be a false constraint.
`photo` and `photo_mime` are set/cleared together (a `CHECK` keeps them
consistent: both null or both non-null). Alternative considered: a separate
`student_photos` table — rejected as premature; one nullable `bytea` column is
simpler and the photo is 1:1 with the student.

### 2. Photo is a separate sub-resource, not part of the JSON body
Student create/edit stays **JSON** like every other form in the app; the photo
is handled by dedicated endpoints:
- `POST /api/groups/[id]/students/[studentId]/photo` — `multipart/form-data`
  upload; validates size + format, stores `bytea` + mime.
- `GET  /api/groups/[id]/students/[studentId]/photo` — returns the raw image
  bytes with the stored `Content-Type` (used directly as an `<img src>`).
- `DELETE /api/groups/[id]/students/[studentId]/photo` — clears the photo.

List/get responses carry a `hasPhoto: boolean` (from `photo IS NOT NULL`),
**never the bytes**, so the list query stays small and repositories don't leak
megabytes upward. Alternative considered: base64-embed the photo in the create/
edit JSON — rejected: it bloats every payload, mixes binary into validation, and
forces re-uploading the image on every text edit.

### 3. Validate photo format by magic bytes, not the client-declared type
Size limit enforced server-side (proposed **2 MB**); format restricted to JPEG
and PNG by **sniffing the leading magic bytes** of the uploaded buffer
(`FF D8 FF` for JPEG, `89 50 4E 47` for PNG), not by trusting the multipart
`Content-Type` header (which the client controls). The sniffed type is what gets
stored as `photo_mime`. Rejections return a plain Catalan message
("La foto ha de ser JPG o PNG." / "La foto supera el límit de mida."). This is
the first binary-validation code, so it lives in the students module (a small
`validatePhoto` helper in the service) and can be promoted to `server/shared`
later if reused.

### 4. Route handlers use the per-group guards, keyed by the student's group
Routes nest under the existing group segment (reusing the `[id]` param name that
`app/api/groups/[id]/...` already uses, with `[studentId]` for the student):
- `GET/POST /api/groups/[id]/students` — list / create
- `GET/PATCH/DELETE /api/groups/[id]/students/[studentId]`
- the `/photo` sub-routes above.

Every handler resolves the session, then calls `requireGroupRead(session, id)`
for reads and `requireGroupWrite(session, id)` for writes **before** touching
data — the first use of these guards in a route (existing routes are
`requireAdmin`). For per-student routes the service also verifies the student
actually belongs to `id` (a student id from another group is a 404), so the
`group_id` in the URL is the single authorization key and cross-group access is
impossible. Alternative considered: top-level `/api/students/[studentId]`
routes that look the group up from the row — rejected: nesting under the group
makes the authorization scope explicit in the URL and matches the observers
route precedent.

### 5. Students live in a new per-group view, outside `/admin`
Reading/writing students is a per-group capability (tutors and observers are
usually **not** admins), so the students list cannot live under the admin-only
`app/(app)/admin/*`. Add a group detail route `app/(app)/groups/[id]` that
renders the group header + the students `DataTable`, reachable by admin, the
group's tutor, and its observers. The page server-checks `requireGroupRead`
before rendering; write affordances (new/edit/delete icons) are shown only when
the session can `requireGroupWrite` (admin or tutor), so observers get a
read-only list. The list reuses `DataTable` (live search, header row, accent
zebra, mobile card layout, icon row actions), `EditDialog` for the create/edit
form (the proposal fields + photo upload), and `ConfirmDialog` for delete.

### 6. Delete is a hard delete relying on FK cascade
Deleting a student issues a single `DELETE FROM students WHERE id = $1 AND
group_id = $2`; the photo lives in the row so it goes with it, and future
grade/snapshot tables will reference `students(id) ON DELETE CASCADE` so they
vanish too. Confirmed in-app via `ConfirmDialog` (never the native `confirm`).
No soft delete, no anonymized rows (per `CLAUDE.md`).

### 7. "Els meus grups" sidebar entry backed by an accessible-groups lookup
So the group page (and thus student management) is reachable without a deep
link, add a permission-aware **"els meus grups"** sidebar entry that lists the
groups the signed-in user can access. This needs a new group lookup:
`listGroupsForUser(userId)` in the groups module, returning the group summaries
where the user is the tutor **or** an observer (the union, deduplicated), via a
single parameterized query joining `groups` and `group_observers`. The entry is
shown to any user who tutors/observes at least one group (harmless for admins,
who also reach every group via the admin list); each item links to
`app/(app)/groups/[id]`. This is scoped by the session's own `userId` — no
authorization decision beyond "your own groups" — so it needs no new guard.
Alternative considered: reuse the admin groups list for everyone — rejected, it
is admin-only by spec and would leak groups the user has no role in.

## Risks / Trade-offs

- **[Risk] Storing photos as `bytea` bloats the DB and row reads** → Mitigation:
  photo bytes are never selected in list/get queries (only `photo IS NOT NULL`);
  the bytes are fetched only through the dedicated `/photo` GET. The 2 MB cap
  bounds per-row size.
- **[Risk] Client spoofs the image `Content-Type`** → Mitigation: format is
  decided by magic-byte sniffing server-side, not the declared type.
- **[Risk] First real use of `requireGroupRead/Write` in routes could leak
  cross-group data** → Mitigation: every per-student query is scoped by both
  `id` (group) and `studentId`; a mismatch is a 404, and unit tests cover
  admin/tutor/observer/outsider paths.
- **[Trade-off] Separate photo endpoints add round-trips** (create student, then
  upload photo) → accepted: keeps text CRUD as clean JSON and avoids
  re-uploading the image on every edit.
- **[Resolved] Non-admin tutors/observers reaching a group page** → the
  "els meus grups" sidebar entry (Decision 7) lists exactly their accessible
  groups and links to each group page; no deep link required.

## Migration Plan

1. Add `server/db/migrations/0006_create_students.sql` (table, `group_id` FK
   with `ON DELETE CASCADE`, `group_id` index, photo consistency `CHECK`).
2. Build the `students` module: `students.types.ts`, `students.schema.ts`
   (zod, Catalan messages), `students.repository.ts` (parameterized SQL,
   group-scoped queries, `hasPhoto` projection + a dedicated photo getter),
   `students.service.ts` (logic + `validatePhoto`), and `*.test.ts`.
3. Add the route handlers under `app/api/groups/[id]/students/**` using
   `requireGroupRead` / `requireGroupWrite`.
4. Add `listGroupsForUser(userId)` to the groups repository + service (tutor ∪
   observer, deduplicated) with tests.
5. Add the `app/(app)/groups/[id]` view with the students `DataTable`, the
   create/edit `EditDialog` (fields + photo upload), and delete `ConfirmDialog`;
   gate write affordances on group-write.
6. Add the permission-aware "els meus grups" sidebar entry (`components/shell/*`)
   that renders `listGroupsForUser` results, linking to each group page.
7. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test` (service logic +
   authorization + photo validation + accessible-groups lookup), and
   `npm run db:migrate` on a scratch DB.

Rollback: the change is additive (new table, module, routes, view); reverting is
dropping the `students` table and removing the new files — no existing schema or
behavior is modified.

## Open Questions

- **Required fields**: ~~is `birth_date` mandatory?~~ **Resolved**: `birth_date`
  is optional (`NULL`), like `email`/`locality`/`postal_address`. Only
  `first_name` and `last_name` are required.
- **Non-admin entry point**: ~~deep links or a list?~~ **Resolved**: a minimal
  permission-aware "els meus grups" sidebar entry is included in this change
  (Decision 7).
- **Photo size limit**: ~~confirm the cap~~ **Resolved**: **2 MB**.
