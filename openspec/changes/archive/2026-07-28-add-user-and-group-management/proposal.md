## Why

`rework-users-and-roles` landed the `users`/`groups` data model and
authorization, but explicitly left admin-facing CRUD screens out of scope.
Right now the only way to create a user or a group is a direct SQL insert
(or the bootstrap-admin seed). An admin needs a working panel to manage
users and groups — the identity/role model is useless in practice without a
way to populate and maintain it.

## What Changes

- Admin can **create, edit, and delete users**: first name, last name,
  email (unique), `login_method` (`local | google`), `is_admin`. For local
  users, the admin sets an initial password (hashed with argon2) and can
  reset it later; Google users never have a password. No public signup path
  is added — user creation stays admin-only.
- Admin can **create, edit, and delete groups**: every group must have
  exactly one tutor, assigned at creation and reassignable afterward. A
  user may tutor several groups. Admin adds/removes a group's observers
  (M:N); a user cannot be both tutor and observer of the same group.
- **Deletion rules** (hard delete, confirmation required):
  - Deleting a group cascades its `group_observers` rows.
  - Deleting a user is **blocked** while that user is the tutor of any
    group (a group can never be left without a tutor — the tutor must be
    reassigned first); deleting a user cascades their `group_observers`
    rows and their `user_preferences` row.
- **New admin UI section** in the app shell sidebar (visible only to
  admins): list/create/edit users and groups, assign tutor/observers.
  Built with the existing design-token system and Catalan microcopy.
- All of the above is admin-only, enforced server-side via `requireAdmin()`.

**Out of scope**: students, competencies, grades, photos.

## Capabilities

### New Capabilities
_None — this exposes management operations over the `users`/`groups` data
model already specified; it doesn't introduce a new domain concept._

### Modified Capabilities
- `users`: adds requirements for admin-driven create/edit/delete of users,
  initial/reset password for local users, and the delete-blocking rule
  around a user's `user_preferences`/observer rows.
- `groups`: adds requirements for admin-driven create/edit/delete of
  groups, tutor assignment/reassignment, observer add/remove, the
  tutor-cannot-also-be-observer-of-same-group constraint, and the
  delete-blocking rule protecting groups from losing their tutor.

## Impact

- **New**: `server/modules/users` gains service/repository functions for
  create, update, delete (with the tutor-block check), and password
  set/reset; `app/api/users` route handlers (list/create/update/delete),
  guarded by `requireAdmin()`.
- **New**: `server/modules/groups` gains service/repository functions for
  create, update (tutor reassignment), delete (cascading observers), and
  observer add/remove (with the tutor/observer exclusivity check);
  `app/api/groups` route handlers, guarded by `requireAdmin()`.
- **New**: admin UI screens under `app/(app)/admin/users` and
  `app/(app)/admin/groups` (or similar), plus a new sidebar nav section
  visible only to admins (`components/shell/nav-items.ts`).
- **No migration** expected — `users`/`groups`/`group_observers` tables
  already exist; the only candidate schema change is an optional DB-level
  constraint preventing a user being both tutor and observer of the same
  group (decide in design whether to enforce at DB or service level).
- **No impact** on auth's login/session behavior — this only adds
  management operations on top of the existing data model.
