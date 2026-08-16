## 1. `users` module: write operations

- [x] 1.1 Extend `server/modules/users/users.schema.ts`: zod schemas for
      create (requires initial password when `login_method = 'local'`,
      rejects a password when `google`), update (name/email/`is_admin`/
      `login_method`), and password set/reset (min length, e.g. 8 chars)
- [x] 1.2 Extend `server/modules/users/users.repository.ts`: `createUser`,
      `updateUser`, `setPasswordHash`, `deleteUser`, `findUsersOverview` (or
      similar list query for the admin UI) — implemented as `listUsers`
- [x] 1.3 Extend `server/modules/users/users.service.ts`:
      - `createUser`: hashes and stores the initial password for `local`
        users; rejects a provided password for `google` users
      - `updateUser`: enforces login-method/password consistency
        (switching to `google` clears `password_hash`; switching to
        `local` requires a password to already exist or be set in the
        same call); rejects duplicate email
      - `setUserPassword`: hashes and stores a new password; rejects for
        `google` users
      - `deleteUser`: rejects if the user is `tutor_id` of any group
        (via `groups` module); otherwise deletes (cascades handled by DB)
      — added `ConflictError` to `server/shared/errors.ts` and
      `isTutorOfAnyGroup` to `groups.repository.ts` (pulled forward from
      task 2.2, needed as a dependency here)
- [x] 1.4 Write service and repository tests covering every scenario in
      `specs/users/spec.md` (duplicate email on create/edit, local-without-
      password rejected, login-method switch consistency, password
      set/reset incl. rejection for google users, delete blocked while
      tutor, delete cascades for non-tutor users)

## 2. `groups` module: write operations

- [x] 2.1 Extend `server/modules/groups/groups.types.ts` if needed (e.g.
      an observer/tutor summary type for the admin UI) — added
      `GroupSummary`
- [x] 2.2 Extend `server/modules/groups/groups.repository.ts`:
      `createGroup`, `updateGroupTutor`, `deleteGroup`, `addObserver`,
      `removeObserver`, `deleteObserversForUserInGroup` (used on tutor
      reassignment) — reused `removeObserver(groupId, tutorId)` for that
      purpose instead of a separate function; also added `findGroupById`
      and `listGroups` (needed for the service/UI)
- [x] 2.3 Create `server/modules/groups/groups.schema.ts`: zod validation
      for create/update/observer-add input
- [x] 2.4 Create `server/modules/groups/groups.service.ts`:
      - `createGroup(tutorId)`
      - `updateGroupTutor(groupId, tutorId)`: reassigns tutor, removes any
        pre-existing `group_observers` row for the new tutor on that group
      - `deleteGroup(groupId)`
      - `addObserver(groupId, userId)`: rejects if `userId` is that
        group's current tutor
      - `removeObserver(groupId, userId)` — exposed as
        `removeObserverFromGroup` to avoid a naming clash with the
        repository function of the same name
- [x] 2.5 Write service and repository tests covering every scenario in
      `specs/groups/spec.md` (create/edit/delete, tutor reassignment
      clearing prior observer row, observer add/remove, tutor-as-observer
      rejected, delete cascades observer rows)

## 3. Admin API routes

- [x] 3.1 Add `app/api/users/route.ts` (GET list, POST create) and
      `app/api/users/[id]/route.ts` (PATCH update, DELETE), all wrapped in
      `requireAdmin()` — also added `server/shared/http-errors.ts` (shared
      error-to-HTTP-response mapper, including a new 409 for `ConflictError`)
- [x] 3.2 Add `app/api/users/[id]/password/route.ts` (POST set/reset
      password), `requireAdmin()`-gated
- [x] 3.3 Add `app/api/groups/route.ts` (GET list, POST create) and
      `app/api/groups/[id]/route.ts` (PATCH update tutor, DELETE), all
      `requireAdmin()`-gated
- [x] 3.4 Add `app/api/groups/[id]/observers/route.ts` (POST add) and
      `app/api/groups/[id]/observers/[userId]/route.ts` (DELETE remove),
      `requireAdmin()`-gated
- [x] 3.5 Ensure every handler validates input with the zod schemas before
      calling the service, and maps service errors (duplicate email,
      tutor-delete-blocked, tutor-as-observer) to appropriate HTTP statuses

## 4. Admin UI

- [x] 4.1 Add "Usuaris" and "Grups" items to the admin nav-item set in
      `components/shell/nav-items.ts` — repointed the existing placeholder
      items to `/admin/users` and `/admin/groups`
- [x] 4.2 Add `app/(app)/admin/users/page.tsx`: list users, links to
      create/edit
- [x] 4.3 Add `app/(app)/admin/users/new/page.tsx` and an edit page/form
      (name, email, login method, is_admin, initial/reset password field)
- [x] 4.4 Add `app/(app)/admin/groups/page.tsx`: list groups (tutor name,
      observer count), links to create/edit
- [x] 4.5 Add `app/(app)/admin/groups/new/page.tsx` and an edit page/form
      (tutor picker, observer add/remove list)
- [x] 4.6 Ensure all admin screens are only reachable/rendered for
      `isAdmin` sessions (defense in depth alongside the API guard) and use
      existing design-token components with Catalan microcopy — each of the
      4 pages redirects non-admin sessions to `/`

## 5. Verification

- [x] 5.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`;
      confirm all pass — 78/78 tests pass, lint and type-check clean
- [x] 5.2 Manually verify against the dev database: create a local user
      with an initial password and log in as them; create a group and
      reassign its tutor; block deleting a tutor-in-use; delete a non-tutor
      user and confirm their observer/preferences rows are gone; attempt
      to add a group's tutor as its own observer and confirm rejection —
      all 5 checks verified against the real dev database (service level,
      not through the browser)
