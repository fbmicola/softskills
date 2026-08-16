## Why

The system models tutors, groups, and per-group roles, but not the people the
whole product exists to assess: the **students** (alumnes) inside each group.
Without students there is nothing to grade, photograph, or snapshot. This change
introduces student management as the next foundational block, scoped to one
group and governed by the existing per-group authorization, so later changes
(capacitats clau, weights, grades, snapshots) have records to attach to.

## What Changes

- **New `students` table** (migration `0006`) with a `group_id` foreign key
  (`NOT NULL`, `ON DELETE CASCADE` — deleting a group drags its students with
  it). Fields: `first_name`, `last_name`, `email`, `birth_date`, `locality`,
  `postal_address`, and an **optional photo stored in the database** (`bytea`)
  plus its mime type. A student belongs to exactly one group.
- **New `students` module** (`repository`, `service`, `types`, `schema`, tests)
  following the layering rule: SQL only in the repository, logic in the service,
  authorization enforced in the route handlers.
- **Per-group authorization on every student operation** (not admin-only):
  - reading a group's students requires `requireGroupRead(groupId)` — admin,
    the group's tutor, or an observer;
  - creating / editing / deleting a student requires
    `requireGroupWrite(groupId)` — admin or the group's tutor. Observers are
    strictly read-only. Access is enforced server-side on every query, keyed by
    the student's group.
- **Photo upload validation**: on upload the server validates size (a fixed
  limit) and format (jpg/png only), rejecting anything else with a plain-text
  Catalan message. The photo is optional; a student without a photo is valid.
- **Student list UI inside a group's view**: a list of that group's students
  using the shared data-management pattern (`DataTable` with live search,
  header row, accent zebra, mobile card layout, icon row actions; create/edit
  in `EditDialog`; delete via `ConfirmDialog`). The form carries the fields
  above plus the photo upload. All errors render as plain Catalan text, never
  raw objects.
- **Hard delete with confirmation**: deleting a student permanently removes the
  row and all data owned by it (today: the photo; in future changes: grades and
  snapshots via cascade). No soft delete, no anonymized rows.
- **"Els meus grups" navigation for non-admins**: so the student management is
  reachable without a deep link, the sidebar gains a permission-aware
  **"els meus grups"** entry that lists the groups where the signed-in user is
  the tutor or an observer, each linking to that group's page. This needs a new
  server-side lookup: *the groups a given user can access* (tutor ∪ observer).
- **Admin entry point to students**: the groups admin screen (`/admin/groups`)
  gains a "veure alumnes" icon-button row action linking to the group's page, so
  admins reach a group's students without a deep link (the group page already
  authorizes admins via group-read).

## Capabilities

### New Capabilities
- `students`: student records scoped to a single group — their data model
  (fields + in-DB photo), the per-group authorization for reading and writing
  them, photo upload validation, hard-delete-with-cascade semantics, and the
  in-group management screen using the shared data-management pattern.

### Modified Capabilities
- `groups`: add a requirement that an authenticated user can list the groups
  they can access (those they tutor or observe), returning group summaries —
  the data behind the "els meus grups" navigation. The existing tutor/observer
  lookups and guard contracts are unchanged.
- `app-shell`: the permission-aware sidebar gains an "els meus grups" entry,
  shown to any user who is the tutor or observer of at least one group, linking
  to each such group's page.

## Impact

- **New**: `server/db/migrations/0006_create_students.sql` — the `students`
  table with the `group_id` FK (`ON DELETE CASCADE`) and photo columns.
- **New**: `server/modules/students/*` — `students.repository.ts`,
  `students.service.ts`, `students.types.ts`, `students.schema.ts`, and their
  `*.test.ts` (service logic + authorization).
- **New**: `app/api/groups/[groupId]/students/*` route handlers (list/create,
  and per-student get/update/delete + photo), each authenticating the session
  and calling `requireGroupRead` / `requireGroupWrite` before touching data.
- **New**: student-list + form UI within the group view, composing the existing
  tokenized `DataTable` / `EditDialog` / `ConfirmDialog` primitives (no new
  design pattern introduced).
- **Reused, unchanged**: `requireGroupRead` / `requireGroupWrite`
  (`server/modules/auth/auth.guards.ts`) and the `groups` table.
- **Modified**: `server/modules/groups/*` — a new "list groups accessible to a
  user (tutor ∪ observer)" lookup (repository + service), and the shell sidebar
  (`components/shell/*`) — a permission-aware "els meus grups" entry plus a new
  `app/(app)/groups/[id]` group page hosting the students list.
- **Data protection**: student data (birth date, address, photo) belongs to
  **minors** — least privilege, input validation, and per-group isolation on
  every server query (RGPD/LOPD, see `project.md`).

**Out of scope**: capacitats clau, competency weights, grades, and snapshots —
those attach to students in later changes.
