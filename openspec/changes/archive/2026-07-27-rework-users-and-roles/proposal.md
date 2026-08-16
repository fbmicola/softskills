## Why

The current model has a single hardcoded admin (Credentials-only) and tutors
that are only ever tied 1:1 to a group with no way to grant read-only access
to anyone else. The real domain needs: any user able to sign in locally (not
just one superadmin), a user able to tutor several groups, and a new
read-only observer role per group. This change replaces the two-table
identity model (`admin_user` + `tutor`) with a single `users` table plus
per-group role tables, matching the model already decided in
`openspec/project.md` ("Users and access", domain glossary, domain model) and
`CLAUDE.md` (tech stack, architecture rules).

## What Changes

- **BREAKING**: Merge `admin_user` and `tutor` into a single `users` table:
  `id`, `email` (unique), `first_name`, `last_name`, `login_method`
  (`local | google`), `password_hash` (nullable, local users only),
  `is_admin` (boolean). Login method and permissions are independent.
- **BREAKING**: Credentials provider now accepts **any** local user (not only
  the bootstrap superadmin) — email + password, hashed with argon2/bcrypt.
  The bootstrap admin is still seeded from `.env` to allow first login.
- Google provider keeps the DB allow-list model (sign-in authorized if the
  email matches a `users` row with `login_method = 'google'`); still no
  domain check.
- **New**: `groups` table (doesn't exist yet) with `tutor_id` — a required
  (`NOT NULL`), non-unique FK to `users`: every group has exactly one tutor,
  a user may tutor several groups.
- **New**: `group_observers` table (`group_id`, `user_id`) modeling the M:N
  read-only observer role: a user may observe many groups, a group may have
  many observers.
- Authorization is derived server-side from `is_admin` plus the acting
  user's per-group roles: admin writes everywhere; a group's tutor writes
  that group; a group's observers read that group. A user can be tutor of
  some groups and observer of others simultaneously — effective access is
  the union, with admin overriding all. Fails closed; client input is never
  trusted for role/permission decisions.

**Out of scope**: admin-facing CRUD screens for managing users/groups
(create/edit users, assign tutor/observer roles) — this change lands the
data model and authorization only; UI for managing them comes in a later
change. Students, competencies, grades, and photos are also out of scope.

## Capabilities

### New Capabilities
- `users`: the merged user identity model (`users` table), replacing the
  separate admin/tutor identities — fields, uniqueness, and the local vs.
  Google login-method distinction.
- `groups`: the `groups` table (tutor assignment) and `group_observers`
  table (observer assignment), and the per-group role rules (exactly one
  tutor per group; a user may tutor/observe many groups).

### Modified Capabilities
- `auth`: login and authorization requirements change —
  - Credentials login: from "admin-only" to "any local user."
  - Google login: allow-list check now resolves against `users` instead of
    a separate `tutor` table (same DB-allow-list behavior, different source
    table).
  - Authorization: replaces the `requireAdmin()` / `requireTutorOwning(groupId)`
    guard pair (built around the old `admin_user`/`tutor` split) with
    authorization derived from `is_admin` plus per-group tutor/observer
    roles (admin > tutor write > observer read, union of group roles).

## Impact

- **New migration**: merges `admin_user` + `tutor` data into `users`
  (preserving existing rows — the bootstrap admin becomes `is_admin = true`,
  the existing tutor row(s) become `is_admin = false`, `login_method =
  'google'`), and creates `groups` + `group_observers`. Drops the old
  `admin_user` and `tutor` tables once data is migrated.
- **Modified**: `server/modules/auth/` — repository (`findAdminByEmail`/
  `findTutorByEmail` replaced by a `users`-backed lookup), service
  (`verifyAdminCredentials`/`authorizeTutorSignIn` updated for the merged
  table and any-local-user login), guards (replace `requireAdmin`/
  `requireTutorOwning` with the new admin/tutor/observer authorization
  model), types, and tests.
- **New**: `server/modules/users/` — repository/service/types/schema/tests
  for the `users` table (used by auth; not yet exposing admin CRUD).
- **New**: `server/modules/groups/` — repository/service/types/schema/tests
  for `groups` + `group_observers` (tutor/observer role lookups; still no
  group CRUD UI).
- **Modified**: `next-auth.config.ts` and session/JWT shape — session now
  carries `isAdmin` plus enough identity (`userId`) for per-request role
  lookups; `adminId`/`tutorId` split is retired.
- **No impact** on student/competency/grade data — none exists yet.
