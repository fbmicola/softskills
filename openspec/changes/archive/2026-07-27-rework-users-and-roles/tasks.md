## 1. Migration

- [x] 1.1 Add `ADMIN_FIRST_NAME`/`ADMIN_LAST_NAME` to `.env` and
      `.env.example` (with fallback defaults, e.g. "Admin"/"Administrador",
      used if unset)
- [x] 1.2 Add migration creating `users` (`id`, `email` unique, `first_name`
      NOT NULL, `last_name` NOT NULL, `login_method` check (`local`|`google`),
      `password_hash` nullable, `is_admin` boolean)
- [x] 1.3 Backfill `users` from existing `admin_user` row (`is_admin = true`,
      `login_method = 'local'`) and existing `tutor` row(s) (`is_admin =
      false`, `login_method = 'google'`); **preserve original ids**
      (`INSERT INTO users (id, ...) SELECT id, ...` — never generate new
      ids); fail loudly on any email collision between the two source
      tables (relies on `users.email UNIQUE` aborting the migration
      transaction). Note: the plain-SQL migration can't read
      `ADMIN_FIRST_NAME`/`ADMIN_LAST_NAME` env vars, so it uses fixed
      placeholder names ('Admin'/'Administrador') for this one-time
      historical backfill; the env vars are used by the (idempotent)
      `db:seed-admin` script for fresh/future bootstraps (see 1.8)
- [x] 1.4 Add migration creating `groups` (`id`, `tutor_id` NOT NULL FK to
      `users`, not unique)
- [x] 1.5 Add migration creating `group_observers` (`group_id`, `user_id`,
      composite PK or unique constraint on the pair)
- [x] 1.6 Migrate `tutor_preferences` to `user_preferences`: rename table,
      rename column `tutor_id` → `user_id`, repoint FK to `users(id)`
      (valid because ids were preserved in 1.3)
- [x] 1.7 Drop `admin_user` and `tutor` tables
- [x] 1.8 Update `server/db/seed-admin.ts` to insert into `users`
      (`is_admin = true`, `login_method = 'local'`, name from
      `ADMIN_FIRST_NAME`/`ADMIN_LAST_NAME`) instead of `admin_user`

## 2. `users` module

- [x] 2.1 Create `server/modules/users/users.types.ts` (`User`,
      `LoginMethod`)
- [x] 2.2 Create `server/modules/users/users.schema.ts` (zod validation for
      user fields)
- [x] 2.3 Create `server/modules/users/users.repository.ts`: find by email,
      find by id
- [x] 2.4 Create `server/modules/users/users.service.ts`: bootstrap-admin
      seeding (idempotent, env-driven) — `server/db/seed-admin.ts` now
      calls this service instead of running raw SQL itself
- [x] 2.5 Write repository and service tests

## 3. `groups` module

- [x] 3.1 Create `server/modules/groups/groups.types.ts` (`Group`)
- [x] 3.2 Create `server/modules/groups/groups.repository.ts`: is-tutor-of
      lookup, is-observer-of lookup (real queries against `groups` /
      `group_observers`, no stub)
- [x] 3.3 Write repository tests against a test database

## 4. Auth module updates

- [x] 4.1 Update `server/modules/auth/auth.types.ts`: replace `Role`/
      `AdminUser`/`Tutor`/`SessionUser` with `SessionUser { userId, isAdmin }`
- [x] 4.2 Update `server/modules/auth/auth.repository.ts` (or delegate to
      `users.repository`): remove `findAdminByEmail`/`findTutorByEmail`,
      use the `users` lookup for both login paths — deleted
      `auth.repository.ts` entirely; `auth.service.ts` now calls
      `users.service.getUserByEmail`
- [x] 4.3 Update `server/modules/auth/auth.service.ts`: any-local-user
      credential verification (`verifyLocalCredentials`); Google allow-list
      check against `users` requiring `login_method = 'google'`
      (`authorizeGoogleSignIn`)
- [x] 4.4 Replace `requireAdmin`/`requireTutorOwning` in
      `server/modules/auth/auth.guards.ts` with `requireAdmin`,
      `requireGroupWrite(groupId)`, `requireGroupRead(groupId)`, built on
      the `groups` module's tutor/observer lookups
- [x] 4.5 Delete `server/modules/auth/group-ownership.stub.ts` (replaced by
      the real `groups` repository lookup)
- [x] 4.6 Update `server/modules/auth/next-auth.config.ts`: `authorize()`
      for any local user; Google `signIn` callback using the new allow-list
      check; `jwt`/`session` callbacks carrying `userId`/`isAdmin` only
- [x] 4.7 Update `types/next-auth.d.ts` session/JWT augmentation for the new
      shape
- [x] 4.8 Update `server/modules/auth/auth.repository.test.ts`,
      `auth.service.test.ts`, `auth.guards.test.ts` for the new model
      (any-local-user login, Google allow-list with login_method check,
      `requireGroupWrite`/`requireGroupRead` scenarios) —
      `auth.repository.test.ts` removed along with `auth.repository.ts`
      (auth no longer has its own SQL)

## 5. `user-preferences` rename

- [x] 5.1 Rename `server/modules/tutor-preferences/` →
      `server/modules/user-preferences/` (files, types, schema, repository,
      service, guards, tests) — `tutorId` → `userId` throughout
- [x] 5.2 Update `app/api/tutor-preferences/route.ts` →
      `app/api/user-preferences/route.ts`, using the new self-only guard
      shape (session `userId`, not `tutorId`)
- [x] 5.3 Update references in `app/(app)/layout.tsx` and
      `app/(app)/settings/` (page + form) to the renamed module/route —
      also updated `components/shell/{nav-items,sidebar,app-shell}.tsx`
      and `app/(app)/page.tsx`, which depended on the now-removed `Role`
      type/`session.user.role` and needed to switch to `isAdmin`

## 6. Verification

- [x] 6.1 Run `npm run db:migrate` against the dev database and confirm it
      completes cleanly — verified `users` backfilled with original ids
      preserved, `user_preferences.user_id` repointed correctly,
      `admin_user`/`tutor` dropped
- [x] 6.2 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`;
      confirm all pass — 48/48 tests pass, lint and type-check clean
- [x] 6.3 Manually verify: local login works for a non-admin local user;
      Google login works for a `login_method = 'google'` user; a
      non-tutor/non-observer session is denied write/read on a group —
      verified against the real dev database (service/guard level, not
      through the browser — actual login UI clicks are the user's to
      drive): non-admin local login succeeds, Google login for
      fborrell@gmail.com succeeds, group's tutor can write, an unrelated
      user is denied both write and read

## 7. Documentation

- [ ] 7.1 Update `openspec/specs/auth/spec.md`'s `## Purpose` section to
      describe the new model (single `users` table, per-group tutor/observer
      roles, `requireGroupWrite`/`requireGroupRead` guards) — delta sync only
      touches `## Requirements`, so this needs a manual edit at archive time
