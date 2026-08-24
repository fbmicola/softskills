## Context

`users.service.deleteUser` already blocks deleting a user who is any group's
`tutor_id` (`isTutorOfAnyGroup`, one row at a time) before calling
`users.repository.deleteUser` (`DELETE FROM users WHERE id = $1`), relying on
`group_observers` and `user_preferences`'s existing `ON DELETE CASCADE` for
the rest of the cleanup. `feedback_sends.sent_by_user_id` is `NOT NULL`
with `ON DELETE RESTRICT`, which today makes deleting *any* user who has
ever sent feedback fail with a raw DB error — this blocks bulk delete (and
arguably was already a latent bug in single delete) and must be fixed first.
`students.repository.bulkRemove` already establishes the transactional
bulk-delete shape this change follows, though with a different failure
policy (see Decisions).

## Goals / Non-Goals

**Goals:**
- Fix the `feedback_sends` FK so deleting a user who has sent feedback
  succeeds, preserving that audit history with the sender set to `NULL`.
- A `DataTable`-selection-powered bulk delete on the users list, mirroring
  `students-manager.tsx`'s bulk-actions bar.
- A best-effort backend: users who are a group's tutor, and the acting
  admin themselves if included in the selection, are skipped and reported
  — never silently dropped, never blocking the rest of the batch.
- Reuse the exact same tutor-check semantics and message as the existing
  single-user delete, so behavior stays consistent between the two paths.

**Non-Goals:**
- No bulk move/edit of users.
- No change to `group_observers`/`user_preferences` cascade behavior
  (already correct).
- No retry/reassignment flow for skipped tutors — the admin still handles
  that manually via the existing per-group tutor reassignment, same as
  today's single-delete block.

## Decisions

- **Migration**: `ALTER TABLE feedback_sends ALTER COLUMN sent_by_user_id
  DROP NOT NULL;` then drop and recreate the FK constraint with `ON DELETE
  SET NULL` (Postgres has no `ALTER CONSTRAINT ... ON DELETE`, so this is a
  `DROP CONSTRAINT` + `ADD CONSTRAINT ... REFERENCES users (id) ON DELETE
  SET NULL`). No data migration needed — existing rows keep their current
  `sent_by_user_id` values; only future user deletions behave differently.
  `MAX(created_at)` (the rate-limit source) doesn't reference the sender at
  all, so this is unaffected.
- **Pre-filter, then a single unconditional bulk delete — not an all-or-
  nothing transaction like `students.bulkRemove`.** Unlike the previous
  bulk-delete features (students, group moves) where a mismatch aborts the
  whole batch, this one is explicitly *best-effort*: skip the excluded rows
  up front, then delete exactly the survivors in one statement. Because the
  exclusions (tutor check, self-check) are computed and applied *before* the
  delete statement runs, the delete itself can't partially fail for a
  business reason anymore — the remaining FK behavior (`group_observers`/
  `user_preferences` cascade, `feedback_sends` `SET NULL` after this
  change) means a plain `DELETE FROM users WHERE id = ANY($ids)` either
  succeeds for all survivors or the whole statement fails atomically on a
  genuine DB error (still wrapped in an explicit transaction for symmetry
  with the rest of this codebase's bulk operations, and so a future added
  step can't accidentally run unprotected).
- **Tutor check is a single batch query**, not N calls to
  `isTutorOfAnyGroup`: a new `groups.repository.findTutorIds(userIds:
  string[]): Promise<Set<string>>` — `SELECT DISTINCT tutor_id FROM groups
  WHERE tutor_id = ANY($1)` — run once for the whole selection.
- **Self-exclusion** compares each candidate id against `session.user.userId`
  (passed into the service by the route, same pattern as `sendFeedback`'s
  `sentByUserId` parameter) — a plain string comparison, no query.
- **Skip-reason precedence**: if the acting admin selects themselves *and*
  they are also a group's tutor, they're reported under the self-exclusion
  reason (checked first) — one reason per skipped user, and self-exclusion
  is the more specific/expected message for that case ("no et pots esborrar
  a tu mateix" is what the admin would expect to see about their own row,
  regardless of any other property it has).
- **UI**: `users-admin.tsx` adopts the same `DataTableSelection` prop
  `students-manager.tsx` already uses (`selectedKeys`/`onSelectedKeysChange`,
  scoped to the current filtered set, "esborra selecció"). The bulk-actions
  bar shows only a single "Esborrar" action (no "moure", unlike students —
  users have no equivalent group-move concept) with the selected count. The
  `ConfirmDialog` description explicitly names both exclusion rules up
  front (tutors, self) so the admin isn't surprised when the returned count
  is lower than the selection size.

## Risks / Trade-offs

- **[Risk]** Changing `sent_by_user_id` to nullable means an old
  `feedback_sends` row can now show "unknown sender" for an admin
  investigating history. → **Mitigation**: explicitly the point — the
  alternative (blocking user deletion forever once they've sent one
  feedback email) is worse; the row keeps every other identifying field
  (group, student, timestamp, recipient, status).
- **[Risk]** A best-effort batch could surprise an admin who expected an
  all-or-nothing outcome. → **Mitigation**: the summary always reports
  exactly who was skipped and why, and the confirmation dialog sets that
  expectation before the action runs — consistent with how the previous
  bulk-delete-with-exclusions feature (students bulk move ignoring
  non-eligible overrides) already communicates partial application.
- **[Trade-off]** A single batch tutor-check query instead of N individual
  calls changes the code path from the existing single-delete's
  `isTutorOfAnyGroup`, so the two paths now share the underlying SQL shape
  but not the exact same function. → **Mitigation**: `isTutorOfAnyGroup`
  stays untouched (single delete keeps working exactly as before);
  `findTutorIds` is additive, sharing the same criterion (`tutor_id` on
  `groups`) so behavior stays identical between both paths.

## Migration Plan

The `feedback_sends` FK migration is additive/non-destructive (no data
change, only future-delete behavior). The rest is additive: new repository/
service functions, new endpoint, new UI selection. Nothing to roll back
beyond reverting the change and, if ever needed, restoring the original FK
(would require handling any `NULL` sender rows created in the meantime).

## Open Questions

None outstanding — the FK fix, best-effort filtering order, and the batch
tutor-check query are settled above.
