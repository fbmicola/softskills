## Context

Today identity is split across two tables (`admin_user`, `tutor`) with two
disjoint session shapes (`role: admin|tutor` + `adminId`/`tutorId`), and two
guards (`requireAdmin()`, `requireTutorOwning(groupId)` — the latter backed
by a stub since no `groups` table exists). A third table,
`tutor_preferences`, has a foreign key to `tutor(id)` from the `add-ui-foundation`
change. `project.md` and `CLAUDE.md` have already been updated to describe
the target model (single `users` table, per-group `tutor`/`observer` roles,
`is_admin` flag) — this change makes the code match that already-decided
model. It's the first change to introduce a real `groups` table, so
`requireTutorOwning`'s stub gets replaced with a real lookup here, not later
as originally planned in the `add-authentication` design.

## Goals / Non-Goals

**Goals:**
- Single `users` table as the only identity source; `admin_user` and `tutor`
  no longer exist as separate tables.
- Any local user can sign in with Credentials, not just the bootstrap admin.
- Real `groups` (tutor FK) and `group_observers` (M:N) tables backing a real
  (non-stubbed) authorization model.
- Session/JWT shape carries `userId` + `isAdmin`; per-group role is looked
  up server-side per request, not embedded in the session (roles can be
  many-to-many and change without re-authenticating).
- `tutor_preferences` becomes `user_preferences`, keyed by `user_id`
  referencing `users(id)`, matching `project.md`'s domain model.

**Non-Goals:**
- Admin UI for managing users/groups/roles (CRUD screens) — out of scope,
  per the proposal; this change only lands data model + authorization.
- Students, competencies, grades — unaffected, don't exist yet.
- Changing how the bootstrap admin is seeded from env (still the same
  mechanism, just writing into `users` instead of `admin_user`).

## Decisions

### 1. One migration merges tables; old tables are dropped, not kept
A single new migration: creates `users`, backfills it from existing
`admin_user` and `tutor` rows (admin row → `is_admin = true`,
`login_method = 'local'`; tutor rows → `is_admin = false`,
`login_method = 'google'`), creates `groups` and `group_observers`, migrates
`tutor_preferences` to `user_preferences` (rename table, rename column
`tutor_id` → `user_id`, repoint FK to `users`), then drops `admin_user` and
`tutor`. Alternative considered: keep old tables and add `users` as a view
or dual-write — rejected, this project has no production data yet and no
external consumers of the old tables, so a clean cut is simpler and avoids
carrying two identity models in parallel.

**Backfill must preserve original ids.** The backfill inserts SHALL be
`INSERT INTO users (id, ...) SELECT id, ... FROM admin_user` /
`... FROM tutor` — never generating new ids. This is required because
`tutor_preferences.tutor_id` (soon `user_preferences.user_id`) references
the tutor's **existing** id; if the backfill generated fresh `users.id`
values, the repointed foreign key (and any existing `tutor_preferences`
rows) would reference ids that no longer match anything, silently orphaning
that data.

### 1a. Bootstrap admin name: env-provided, columns stay `NOT NULL`
`admin_user` never had `first_name`/`last_name` columns — the current
`.env` only provides `ADMIN_EMAIL`/`ADMIN_PASSWORD_HASH`. Since `users.
first_name`/`last_name` are real display fields used throughout the UI
(sidebar profile name, per `project.md`), they SHALL be `NOT NULL` for data
consistency — not nullable. Two new env vars, `ADMIN_FIRST_NAME` and
`ADMIN_LAST_NAME`, are added (with sensible defaults, e.g. "Admin" /
"Administrador", if unset) so both the migration's backfill and the
`db:seed-admin` script can populate them. Alternative considered: make the
columns nullable — rejected, it would let every future admin-created user
also skip a name, which the UI isn't designed to handle gracefully, for a
problem that's really just "the bootstrap admin's name was never
configured."

### 2. Session carries `userId` + `isAdmin` only; roles are looked up per request
`SessionUser` becomes `{ userId: string; isAdmin: boolean }`. Per-group role
(tutor/observer) is **not** embedded in the JWT — it's resolved server-side
per request via the `groups`/`group_observers` module. Alternative
considered: embed the user's full list of tutor/observer group ids in the
JWT — rejected, that list can change (admin reassigns roles) and would grow
unboundedly for a user with many groups; a stale JWT could grant access
after a role is revoked until token expiry. A per-request lookup is slightly
more DB work but stays correct immediately.

### 3. Guards: replace `requireAdmin`/`requireTutorOwning` with three composable checks
- `requireAdmin(session)` — same shape as before, now checks `isAdmin`
  instead of `role === "admin"`.
- `requireGroupWrite(session, groupId)` — passes if `isAdmin` **or** the
  user is that group's `tutor_id`.
- `requireGroupRead(session, groupId)` — passes if `isAdmin` **or**
  `requireGroupWrite` would pass **or** the user has a `group_observers` row
  for that group (i.e. admin ⊇ tutor ⊇ observer for that group).
All three fail closed (missing/invalid session → denied) and live in
`server/modules/auth` (or a shared location if `groups` needs to depend on
them — resolved by having `auth` depend on a small `groups` repository
function, not the reverse, keeping layering `auth → groups.repository` one
-directional and avoiding a cycle).

### 4. `users` and `groups` as separate modules from `auth`
`server/modules/users` owns the `users` table CRUD/lookup (used by `auth`
for login, and later by admin UI). `server/modules/groups` owns `groups` +
`group_observers` (tutor/observer role lookups, used by the new guards).
`auth` depends on both for login and authorization but contains no SQL of
its own beyond what it already has. This mirrors the existing
module-per-concern convention and keeps `auth` from re-implementing user/
group storage.

### 5. `tutor_preferences` → `user_preferences`, renamed end-to-end
Table, column (`tutor_id` → `user_id`), and the `tutor-preferences` module
(repository/service/types/schema/guards/tests) are renamed to
`user-preferences` / `user_id` throughout, including the API route and the
`(app)` layout/settings UI that reference it. Alternative considered:
leave the module named `tutor-preferences` since only tutors used it so
far — rejected, the FK and column name would now be misleading (`tutor_id`
pointing at `users`, not a `tutor`-specific table), and `project.md` already
names it `UserPreferences`.

### 6. `db:seed-admin` script targets `users`, not `admin_user`
`server/db/seed-admin.ts` currently inserts into `admin_user`, which this
migration drops. It SHALL be updated to insert into `users` with
`is_admin = true`, `login_method = 'local'`, and the env-provided
`ADMIN_FIRST_NAME`/`ADMIN_LAST_NAME` (see Decision 1a) — otherwise
`npm run db:seed-admin` breaks the moment the migration lands, independent
of the one-time backfill (this script is meant to be re-run on fresh
databases, not just at migration time).

### 7. (Optional) Prevent a user being both tutor and observer of the same group
Being a group's tutor already implies write (and therefore read) access to
that group, so an observer row for the same user/group pair is redundant.
The `groups` service MAY reject adding a `group_observers` row when that
user is already the group's `tutor_id`, to keep the data unambiguous.
Marked optional/minor since no admin UI exists yet to create such a row
either way — worth having if it's cheap, not worth blocking the change on.

## Risks / Trade-offs

- **[Risk] Merging `admin_user`/`tutor` data during migration could silently
  duplicate or drop rows if emails collide** → Mitigation: the migration
  asserts uniqueness on `email` when inserting into `users`; if the bootstrap
  admin's email happens to already exist as a tutor row (unlikely, different
  domains today), the migration should fail loudly rather than merge them
  silently — treated as a data conflict to resolve manually, not auto-merged.
- **[Risk] Per-request group-role lookups add DB round-trips to every
  group-scoped request** → Mitigation: acceptable for now (row-level select
  by group id + user id, indexed on the FK); revisit only if it becomes a
  measured bottleneck.
- **[Risk] Renaming `tutor_preferences` → `user_preferences` touches code
  from two prior changes (`add-authentication`, `add-ui-foundation`)** →
  Mitigation: mechanical rename (table, column, module, route, UI
  references); covered by re-running the existing preferences tests under
  their new names/shapes.
- **[Trade-off] Dropping `admin_user`/`tutor` outright vs. an intermediate
  compatibility view**: simpler code, but means this migration is not
  trivially reversible — accepted given no production data exists yet.

## Migration Plan

1. Add env vars `ADMIN_FIRST_NAME`/`ADMIN_LAST_NAME` to `.env`/`.env.example`.
2. Add the merge migration: create `users` (`first_name`/`last_name`
   `NOT NULL`); backfill from `admin_user` + `tutor` **preserving original
   ids** (`INSERT INTO users (id, ...) SELECT id, ...`), using the new env
   vars for the admin's name; create `groups` (no rows yet — no
   group-creation UI exists); create `group_observers`; migrate
   `tutor_preferences` → `user_preferences` (rename + repoint FK to
   `users(id)` — safe because ids were preserved); drop `admin_user`,
   `tutor`.
3. Update `server/db/seed-admin.ts` to insert into `users`
   (`is_admin = true`, `login_method = 'local'`, name from the new env
   vars) instead of `admin_user`.
4. Add `server/modules/users` (types, schema, repository, service, tests).
5. Add `server/modules/groups` (types, schema, repository — tutor/observer
   lookups — service, tests). Groups have no creation flow yet in this
   change; the repository only supports lookups needed by authorization.
6. Update `server/modules/auth`: repository (drop `findAdminByEmail`/
   `findTutorByEmail`, add a `users`-backed lookup), service (any-local-user
   credential verification; Google allow-list against `users`), types
   (`SessionUser` → `{ userId, isAdmin }`), guards (`requireAdmin`,
   `requireGroupWrite`, `requireGroupRead`), `next-auth.config.ts` (JWT/
   session callbacks), and tests.
7. Rename `server/modules/tutor-preferences` → `server/modules/user-preferences`
   (module, table/column, API route, UI references), update tests.
8. Remove `server/modules/auth/group-ownership.stub.ts` — replaced by the
   real `groups` repository lookup; no longer needed.
9. Run full test suite; manually verify local login (any user), Google
   login (allow-list), and that a denied-role request fails closed.
10. At archive time, update `openspec/specs/auth/spec.md`'s `## Purpose`
    section to describe the users/roles model (it currently still says
    "admin superuser" + "tutors" restricted by the old model) — delta sync
    only touches `## Requirements`, so `## Purpose` needs a manual edit,
    same as was done when the previous change archived (see that change's
    own note about the stale-Purpose gap).

## Open Questions

- Whether `requireGroupWrite`/`requireGroupRead` should live under
  `server/modules/auth` or `server/modules/groups` — leaning `auth` (keeps
  all authorization primitives in one place) with `groups` exposing only
  data lookups; to confirm during task breakdown.
