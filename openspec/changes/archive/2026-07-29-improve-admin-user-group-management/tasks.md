## 1. Migration

- [x] 1.1 Add migration `0005`: `ALTER TABLE users ADD COLUMN codi_docent
      TEXT`, plus a partial unique index
      `CREATE UNIQUE INDEX ... ON users (codi_docent) WHERE codi_docent IS
      NOT NULL`
- [x] 1.2 In the same migration: `ALTER TABLE groups ADD COLUMN classroom
      TEXT` (nullable), and add `name` / `code` as nullable first
- [x] 1.3 Backfill the existing group rows with non-colliding `name` and
      `code` derived from each row's unique `id`, then `ALTER COLUMN name
      SET NOT NULL`, `ALTER COLUMN code SET NOT NULL`, and add a `UNIQUE`
      constraint on `groups.code`
- [x] 1.4 Run `npm run db:migrate` against the dev DB and confirm it
      completes cleanly and the 2 existing groups got valid name/code —
      verified: backfilled name/code non-colliding, partial index present

## 2. `users` module — `codi_docent`

- [x] 2.1 Add `codiDocent: string | null` to `User` in
      `server/modules/users/users.types.ts` and the repository row mapping
      + SELECT columns
- [x] 2.2 Extend create/update zod schemas in `users.schema.ts` with an
      optional `codiDocent` (trimmed, non-empty when present), Catalan
      messages
- [x] 2.3 Repository: include `codi_docent` in insert/update; add
      `findUserByCodiDocent` for the uniqueness check
- [x] 2.4 Service: on create/update, if `codiDocent` is provided and already
      belongs to another user, throw `ConflictError` (Catalan message);
      allow clearing it to null
- [x] 2.5 Update `users` service/repository tests for the new field
      (set, duplicate rejected, multiple nulls allowed, clear)

## 3. `groups` module — `name` / `code` / `classroom`

- [x] 3.1 Add `name`, `code`, `classroom` to `Group` and `GroupSummary` in
      `server/modules/groups/groups.types.ts` and the repository row mapping
      + SELECT columns (incl. `listGroups`)
- [x] 3.2 Extend `groups.schema.ts`: create/update require `name` and
      `code`, `classroom` optional, Catalan messages
- [x] 3.3 Repository: include the columns in insert/update; add
      `findGroupByCode` for the uniqueness check; `createGroup`/`updateGroup`
      accept the new fields
- [x] 3.4 Service: enforce `code` uniqueness on create/edit (→ `ConflictError`,
      Catalan); `updateGroup` handles name/code/classroom alongside tutor
      reassignment (renamed from `updateGroupTutor`)
- [x] 3.5 Update `groups` service/repository tests for the new fields and
      code uniqueness

## 4. API routes

- [x] 4.1 Extend `app/api/users` create/update handlers to accept/validate
      `codiDocent` (handlers pass `parsed.data`; schema now carries the
      field; plain-text errors kept)
- [x] 4.2 Extend `app/api/groups` create/update handlers to accept/validate
      `name`/`code`/`classroom` (schema carries them; PATCH route updated
      to call the renamed `updateGroup`)
- [x] 4.3 Confirm every touched route still maps `ConflictError` → 409 with
      a plain-text Catalan message (no raw objects) — all use
      `errorToResponse` + `zodErrorMessage`

## 5. Shared UI primitives

- [x] 5.1 Add shadcn `Dialog` and `Table` primitives under `components/ui/`
- [x] 5.2 Add a `--row-alt` token derived from the accent (subtle
      `color-mix` wash) in `app/globals.css`, mapped through `@theme`
- [x] 5.3 Build `components/data-table.tsx` (`DataTable`): generic over a
      row type; columns (`key`, `header`, `render`), pinned keyword search
      filtering across visible columns (client-side), header row, hairline
      separators, accent-derived zebra (`odd:bg-row-alt`), toolbar slot and
      per-row actions
- [x] 5.4 Build `components/edit-dialog.tsx` (`EditDialog`): titled dialog
      wrapping a form body, cancel / X, closes on backdrop/Escape without
      saving
- [x] 5.5 Build `components/confirm-dialog.tsx` (`ConfirmDialog`): in-app
      confirm/cancel dialog that replaces `window.confirm`, renders a
      server-provided plain-text message (e.g. blocked-delete reason) inline

## 6. Rewrite admin screens

- [x] 6.1 Rewrite `app/(app)/admin/users/page.tsx` to a `DataTable`
      (columns: name, email, teacher code, role, login method) with a
      keyword search, a "Nou usuari" button opening an `EditDialog`, per-row
      edit opening the same dialog, and delete via `ConfirmDialog`
- [x] 6.2 Move the user create/edit form into a dialog body component
      (name, cognoms, email, `codi_docent`, login method, is_admin,
      password fields), wired to the API with plain-text error display;
      remove `app/(app)/admin/users/new` and `.../[id]` and the old
      `user-form.tsx` / `users-list.tsx`
- [x] 6.3 Rewrite `app/(app)/admin/groups/page.tsx` to a `DataTable`
      (columns: name, code, classroom, tutor, observer count) with search,
      a "Nou grup" button opening an `EditDialog`, per-row edit, and delete
      via `ConfirmDialog`
- [x] 6.4 Move the group create/edit form into a dialog body component
      (name, code, classroom, tutor picker, observer add/remove), wired to
      the API with plain-text error display; remove
      `app/(app)/admin/groups/new` and `.../[id]` and the old
      `group-form.tsx` / `groups-list.tsx` — observers loaded on demand via
      a new `GET /api/groups/[id]/observers`
- [x] 6.5 Confirm both screens stay admin-only (server-side redirect for
      non-admins) and re-theme (zebra) with a changed accent — both pages
      redirect non-admins; zebra uses `--row-alt` (accent color-mix)

## 7. Verification

- [x] 7.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`;
      confirm all pass — lint clean, type-check clean, 90/90 tests pass
- [x] 7.2 Manually verify against a clean dev server — automated portion
      done (both `/admin/users` and `/admin/groups` compile with no errors;
      migration applied; backend behaviors — code/codi_docent uniqueness,
      blocked-tutor delete — covered by the 90 passing tests against the
      real dev DB). The interactive click-through (live search, modal
      create/edit + cancel, zebra re-theming on accent change, readable
      duplicate errors, in-app delete confirm + blocked-reason) needs an
      authenticated admin session and is left for the user to drive at
      http://localhost:3000 (server running on port 3000)
