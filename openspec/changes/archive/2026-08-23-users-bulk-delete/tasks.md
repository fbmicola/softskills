## 1. Migration

- [x] 1.1 Create `server/db/migrations/0015_feedback_sends_sender_nullable.sql`:
      `ALTER TABLE feedback_sends ALTER COLUMN sent_by_user_id DROP NOT
      NULL;`, then `ALTER TABLE feedback_sends DROP CONSTRAINT
      <fk-name>;` and `ALTER TABLE feedback_sends ADD CONSTRAINT
      <fk-name> FOREIGN KEY (sent_by_user_id) REFERENCES users (id) ON
      DELETE SET NULL;` (look up the actual auto-generated constraint name
      from `0013_create_feedback_sends.sql`'s column definition, or query
      `information_schema` if needed). Run the migration locally.

## 2. Groups: batch tutor check

- [x] 2.1 Add `findTutorIds(userIds: string[]): Promise<Set<string>>` to
      `server/modules/groups/groups.repository.ts`: `SELECT DISTINCT
      tutor_id FROM groups WHERE tutor_id = ANY($1::uuid[])`, returning a
      `Set` of the matching ids. Leaves `isTutorOfAnyGroup` untouched (still
      used by single-user delete).
- [x] 2.2 Unit-test `findTutorIds` against the test DB: returns the ids of
      users who tutor at least one group among the given candidates; excludes
      candidates who tutor no group; returns an empty set for an empty input
      or when none of the candidates tutor a group.

## 3. Users: bulk-delete schema, repository, service

- [x] 3.1 Add `bulkDeleteUsersSchema` to
      `server/modules/users/users.schema.ts`: `{ userIds:
      z.array(z.string().uuid()).min(1, "...") }`.
- [x] 3.2 Add `bulkDelete(userIds: string[]): Promise<number>` to
      `users.repository.ts`: `DELETE FROM users WHERE id = ANY($1::uuid[])`
      wrapped in an explicit transaction (`BEGIN`/`COMMIT`/`ROLLBACK`, for
      symmetry with the rest of this codebase's bulk operations), returning
      the deleted row count.
- [x] 3.3 Add `bulkDeleteUsers(userIds: string[], actingAdminId: string):
      Promise<{ deleted: number; skipped: { userId: string; reason:
      "self" | "tutor" }[] }>` to `users.service.ts`: validates via
      `bulkDeleteUsersSchema`; partitions `userIds` — self-exclusion first
      (`id === actingAdminId`), then a batch `findTutorIds` call for the
      remaining candidates; calls `bulkDelete` with the survivors (skip the
      call entirely, returning `0`, if the survivor list is empty); returns
      the aggregated summary.
- [x] 3.4 Unit-test `bulkDeleteUsers` (mocking `groups.repository.findTutorIds`
      and `users.repository.bulkDelete`): a selection with no exclusions
      deletes everyone and reports zero skipped; a tutor in the selection is
      skipped with reason `"tutor"` and not passed to `bulkDelete`; the
      acting admin included in the selection is skipped with reason
      `"self"`; an admin who is both included and a tutor is skipped with
      reason `"self"` only (not double-reported); `bulkDelete` is not called
      at all when every candidate is excluded.
- [x] 3.5 Unit-test the repository `bulkDelete` against the test DB: deletes
      exactly the given users and cascades their `group_observers`/
      `user_preferences` rows; a deleted user's existing `feedback_sends`
      rows survive with `sent_by_user_id` set to `NULL` and every other
      field unchanged (depends on the 0015 migration).

## 4. API route

- [x] 4.1 Create `app/api/admin/users/bulk-delete/route.ts` with a `POST`
      handler: resolve the session, `requireAdmin(session?.user)`, parse the
      body with `bulkDeleteUsersSchema` (`safeParse`, matching the existing
      route convention), call `bulkDeleteUsers(parsed.data.userIds,
      session.user.userId)`, return the summary as JSON;
      `errorToResponse` on failure.

## 5. UI: users-admin bulk selection and delete

- [x] 5.1 In `users-admin.tsx`, add `selectedIds: Set<string>` state and
      pass `selection={{ selectedKeys: selectedIds, onSelectedKeysChange:
      setSelectedIds }}` to the `DataTable` (admin-only screen, always
      enabled — no `canWrite` gating needed here since the whole screen is
      already admin-only).
- [x] 5.2 Render an "Amb els usuaris seleccionats…" bulk-actions bar when
      `selectedIds.size > 0`, showing the selected count and a single
      "Esborrar" button.
- [x] 5.3 Wire "Esborrar" to a `ConfirmDialog` (in-app, never a browser
      popup) whose description states the selected count and that tutors
      and the admin's own account will be excluded from the deletion; on
      confirm, POST `{ userIds: [...selectedIds] }` to
      `/api/admin/users/bulk-delete`, show the returned skipped
      reasons/count and any plain-Catalan error, clear `selectedIds`, and
      `router.refresh()` on success.

## 6. Verification

- [x] 6.1 Run `npm run test` and confirm all new and existing tests pass.
      (361 tests, all green.)
- [x] 6.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
      (Both clean.)
- [x] 6.3 Manually run the app as admin: select a mix including a group
      tutor, yourself, and a few ordinary users; confirm the bulk delete
      skips the tutor and yourself with the right reasons and deletes the
      rest; confirm a user who previously sent feedback can now be deleted
      and their `feedback_sends` rows survive with a null sender; confirm a
      non-admin cannot reach the endpoint.
