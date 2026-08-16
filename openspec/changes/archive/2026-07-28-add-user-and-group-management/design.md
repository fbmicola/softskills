## Context

`server/modules/users` currently only supports `findUserByEmail`,
`findUserById`, and `upsertBootstrapAdmin` (used by login and the bootstrap
seed). `server/modules/groups` only supports `isGroupTutor`/`isGroupObserver`
read lookups used by the `auth` guards. Neither module has any write path
beyond the bootstrap admin. This change adds the write paths (create/update/
delete) and the admin-facing UI to drive them, without touching login,
sessions, or the existing `requireAdmin`/`requireGroupWrite`/`requireGroupRead`
guards — every new endpoint is simply gated by `requireAdmin()`.

## Goals / Non-Goals

**Goals:**
- Admin CRUD for `users` (create, edit, delete) and `groups` (create, edit,
  delete), including tutor assignment/reassignment and observer add/remove.
- Enforce the two structural invariants at the service layer: a group
  always has exactly one tutor (delete-blocked otherwise), and a user
  cannot be both tutor and observer of the same group.
- Admin-only UI section reusing the existing app shell/design tokens.

**Non-Goals:**
- Any change to login, session shape, or the `auth` guards themselves.
- Self-service profile editing by non-admins (covered already by
  `user-preferences`, unrelated to this change).
- Students, competencies, grades — unaffected.
- Bulk import/export of users or groups.

## Decisions

### 1. Password set/reset is a dedicated service function, not part of generic user update
`users.service` gets `setUserPassword(userId, plainPassword)` (hashes with
argon2, writes `password_hash`), separate from `updateUser(userId, patch)`
(name/email/`is_admin`/`login_method`). Alternative considered: fold the
password into the generic update patch — rejected, hashing is a distinct
operation with its own validation (min length, only valid for
`login_method = 'local'`), and keeping it separate avoids accidentally
overwriting a Google user's `password_hash` or silently no-op-ing a typo'd
field name.

### 2. Switching a user's `login_method` clears/requires the password field accordingly
`updateUser` SHALL enforce the same invariant `users.repository` already
relies on structurally: `login_method = 'google'` implies `password_hash`
is null, `login_method = 'local'` requires a `password_hash` to exist (set
via `setUserPassword`, immediately if switching a Google user to local, or
already present). Alternative considered: allow `login_method` to change
freely with a dangling/stale password hash — rejected, that would silently
leave a Google-login user with a working local password, or a local user
with no way to log in.

### 3. Delete-user blocks on tutor status; cascades observer rows and preferences
`deleteUser(userId)` first checks (via `groups.repository`) whether the
user is `tutor_id` of any group; if so, it SHALL reject with a clear error
naming which group(s) need reassignment first — never auto-reassign or
auto-delete the group. If clear, it deletes the user, which cascades
`group_observers` (`ON DELETE CASCADE`, already in place from
`rework-users-and-roles`) and `user_preferences` (also already `ON DELETE
CASCADE`) automatically at the DB level — the service doesn't need to
manually clean those up. Alternative considered: cascade-delete a user's
groups too if last-standing — rejected, silently deleting groups (and
everything that will eventually hang off them: students, grades) as a
side effect of deleting a user is far too destructive; forcing explicit
reassignment is safer.

### 4. Delete-group cascades observers only (no tutor to reassign)
`deleteGroup(groupId)` deletes the group row; `group_observers` cascade
automatically (`ON DELETE CASCADE`). No user-facing blocking rule is needed
here since the group, not the user, is being removed.

### 5. Tutor ≠ observer of the same group, enforced at the service layer
`addObserver(groupId, userId)` SHALL reject if `userId` is already that
group's `tutor_id` (checked via `groups.repository.isGroupTutor`).
Conversely, `setGroupTutor(groupId, tutorId)` (create or reassignment)
SHALL remove any existing `group_observers` row for that same
`(groupId, tutorId)` pair rather than leaving a redundant/contradictory
one. Alternative considered: add a DB-level `CHECK`/exclusion constraint
spanning both `groups` and `group_observers` — rejected as unnecessarily
complex for Postgres (no direct cross-table CHECK); the service layer is
the right place since ownership assignment always goes through it (no
other write path exists), and the design has been reviewed with that
db-vs-service trade-off in mind, per the proposal.

### 6. Admin API surface: `app/api/users`, `app/api/groups`
REST-ish route handlers, all wrapped in `requireAdmin()`:
- `GET/POST /api/users`, `PATCH/DELETE /api/users/[id]`,
  `POST /api/users/[id]/password` (set/reset).
- `GET/POST /api/groups`, `PATCH/DELETE /api/groups/[id]`,
  `POST/DELETE /api/groups/[id]/observers/[userId]`.
Each handler: authenticate → `requireAdmin()` → validate body with zod →
call service → map result/errors to HTTP status. No business logic in
handlers, per the project's layering rule.

### 7. Admin UI as a new sidebar section, reusing existing shell primitives
Add `Usuaris` and `Grups` items to the admin nav-item set in
`components/shell/nav-items.ts` (already role-aware via `getNavItemsForUser`),
pointing at `app/(app)/admin/users` and `app/(app)/admin/groups`. List/
create/edit forms are built from existing `components/ui/*` primitives
(button, input, switch, etc.) — no new design-token or shell work needed,
only new screens plugged into the existing shell per its own design intent.

## Risks / Trade-offs

- **[Risk] Deleting a user while forgetting to check tutor status could
  orphan a group** → Mitigation: the block happens in the service (Decision
  3), before any DB delete is issued, and is unit-tested for both the
  blocked and allowed paths.
- **[Risk] Race condition: two concurrent requests reassign the same
  group's tutor** → Mitigation: last-write-wins is acceptable here (no
  concurrent-editing UI, single admin in practice); not engineering around
  it now.
- **[Trade-off] Enforcing tutor≠observer at the service layer instead of
  the database** means a direct SQL insert (bypassing the service) could
  still create a contradictory row — accepted since the service is the
  only write path in this codebase (per CLAUDE.md's layering rule: SQL
  only in repositories, called only from services).
- **[Risk] Password strength/validation left unspecified** → Mitigation:
  reuse a simple minimum-length zod check consistent with existing patterns
  (`localCredentialsSchema` already required `min(1)` for login; a set/reset
  endpoint should require a stronger minimum, e.g. 8 characters) — finalized
  in the `users` schema, not a new mechanism.

## Migration Plan

No schema migration is required — `users`, `groups`, and `group_observers`
already exist with the needed columns and cascade behavior from
`rework-users-and-roles`. This change is additive at the service/API/UI
layers only:

1. Extend `server/modules/users`: `createUser`, `updateUser`,
   `setUserPassword`, `deleteUser` (with the tutor-block check), repository
   functions backing each, schema validation, tests.
2. Extend `server/modules/groups`: `createGroup`, `updateGroup` (tutor
   reassignment), `deleteGroup`, `addObserver`/`removeObserver` (with the
   tutor/observer exclusivity check), repository functions, schema
   validation, tests.
3. Add `app/api/users` and `app/api/groups` route handlers, all
   `requireAdmin()`-gated.
4. Add the admin nav items and `app/(app)/admin/users`,
   `app/(app)/admin/groups` screens (list + create/edit forms).
5. Run full test suite; manually verify: creating a user/group, reassigning
   a tutor, blocking delete of a tutor-in-use, cascading delete of a
   non-tutor user's observer rows and preferences, rejecting
   tutor-as-observer.

## Open Questions

- Exact minimum password length/complexity for admin-set passwords — to
  pick a simple, documented minimum (e.g. 8 characters) during task
  breakdown; not a design blocker.
