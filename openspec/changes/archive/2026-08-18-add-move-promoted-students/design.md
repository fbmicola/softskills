## Context

Today a student's `group_id` is fixed at creation (`server/modules/students/`
has no update path for it, and the `students` spec explicitly says so). Grades
live in `grades` keyed by `student_id` + `group_competency_id` (competencies
belong to a group, so a grade is implicitly tied to the student's group).
Snapshots freeze a group's grades per date in `group_snapshots` /
`snapshot_grades`, the latter keyed by `student_id` with no direct group
column — a student's snapshot rows across groups can only be scoped by joining
through `group_snapshots.group_id`. `snapshots.repository.ts` already
establishes the `pool.connect()` + `BEGIN`/`COMMIT`/`ROLLBACK` transaction
pattern this change reuses.

## Goals / Non-Goals

**Goals:**
- A transactional, admin-only endpoint that moves a set of students from one
  group to another, cleaning up data that no longer applies at the destination
  (grades, this group's snapshot history for those students) and resetting
  `promotes`.
- A one-click UI action on the Alumnes tab that moves everyone currently
  marked `promotes = true` in this group to an admin-chosen destination group,
  behind an in-app confirmation that spells out the consequences.
- The endpoint itself is generic (`studentIds` + `destinationGroupId`) so a
  future "move an arbitrary selection" UI (change 2, out of scope here) can
  call it without a new endpoint.

**Non-Goals:**
- No multi-select UI for an arbitrary subset of students (change 2).
- No tutor-initiated moves — admin only, even though the tutor has group-write
  access to students otherwise.
- No change to how grades/snapshots are computed or displayed; only how they
  are discarded on move.
- No new DB migration — existing tables already support these operations with
  plain SQL.

## Decisions

- **Repository-level transaction, not application-level.** A new
  `server/modules/students/students.repository.ts` function
  `moveStudents(originGroupId, studentIds, destinationGroupId)` runs the whole
  operation inside one `BEGIN`/`COMMIT`/`ROLLBACK` block on a dedicated
  `pool.connect()`ed client, mirroring `snapshots.repository.ts`. All-or-
  nothing: if any step fails (e.g. a concurrent delete), nothing is
  committed — no partial moves.
- **Origin-membership and destination-existence are checked inside the same
  transaction**, not as separate pre-checks: `SELECT id FROM students WHERE
  group_id = $origin AND id = ANY($studentIds) FOR UPDATE` — if the returned
  row count doesn't match `studentIds.length`, the service raises a
  `ValidationError` ("Algun dels alumnes seleccionats no pertany a aquest
  grup.") and the transaction rolls back. Destination existence is checked with
  `SELECT id FROM groups WHERE id = $destinationGroupId` — missing raises
  `NotFoundError`. `destinationGroupId === originGroupId` is rejected by the
  service before opening a transaction at all (cheap, no DB round trip
  needed).
- **Deletion order inside the transaction**: (1) `DELETE FROM snapshot_grades
  WHERE student_id = ANY($studentIds) AND snapshot_id IN (SELECT id FROM
  group_snapshots WHERE group_id = $origin)` — scoped to the origin group's
  snapshots only, so if a student was ever moved before and has snapshot rows
  tied to a *different* group's snapshots, those are untouched (only this
  group's history is being left behind); (2) `DELETE FROM grades WHERE
  student_id = ANY($studentIds)` — a grade only makes sense against the
  origin group's competencies, so all of it goes, not just an origin-scoped
  subset; (3) `UPDATE students SET group_id = $destination, promotes = false
  WHERE id = ANY($studentIds)`.
- **Empty `studentIds` is rejected at the schema level** (zod
  `.min(1)`) — the endpoint is not a no-op destination-existence check.
- **New service function `moveStudentsToGroup`** in
  `students.service.ts` owns validation (zod schema, destination-equals-origin
  check) and calls the repository function; it returns nothing (`void`) on
  success — the UI already has the updated list via `router.refresh()`.
- **Endpoint**: `POST /api/groups/[id]/students/move`, body `{ studentIds:
  string[], destinationGroupId: string }`, guarded by `requireAdmin` (not
  `requireGroupWrite` — this is intentionally admin-only per the proposal,
  regardless of tutor status on either group). Route lives under the *origin*
  group's `[id]` because that's the group whose write access would matter if
  this were ever opened to tutors later, and it matches the existing
  `/api/groups/[id]/students/...` sub-resource shape.
- **UI**: the "Moure l'alumnat que promociona a…" control is rendered only
  when `isAdmin` (threaded down from the group page's session, alongside the
  existing `canWrite`, not derived from it — a tutor can have `canWrite=true`
  but must not see this control). The destination dropdown lists every other
  group in the system (`listGroups()` minus the current group, already
  available via the admin-only groups list — reusing it here does not leak
  anything an admin couldn't already see). The action is disabled with an
  inline hint when no student in the current list has `promotes = true`
  (computed client-side from the already-loaded `students` prop — no extra
  request). Confirming opens the existing `ConfirmDialog` primitive (in-app,
  not `window.confirm`) whose description lists the three consequences from
  the proposal; on confirm it POSTs the ids of the currently promoted students
  plus the chosen destination, then `router.refresh()`.

## Risks / Trade-offs

- **[Risk]** Deleting `grades` and this group's `snapshot_grades` for moved
  students is irreversible (by design, per the proposal). → **Mitigation**:
  the in-app confirmation dialog explicitly names both losses before the admin
  confirms; no soft-delete/undo is in scope, consistent with how student
  deletion already works elsewhere in this codebase.
- **[Risk]** `FOR UPDATE` on the origin-membership check adds row locking
  under concurrent moves of overlapping student sets. → **Mitigation**:
  moves are a rare, manual, admin-only action (end of year); lock contention
  in practice is negligible, and correctness (no double-move) matters more
  here than throughput.
- **[Trade-off]** The endpoint accepts an arbitrary `studentIds` array instead
  of being hardcoded to "students with promotes = true", so the same endpoint
  can be reused by change 2's free-selection UI without modification — at the
  cost of the origin-membership check being mandatory server-side (already
  planned above, so no extra cost in practice).

## Migration Plan

Additive only: new repository/service functions, new endpoint, new UI control.
No schema changes. Nothing to roll back beyond reverting the change; existing
students, grades, and snapshots are unaffected until an admin explicitly moves
students.

## Open Questions

None outstanding — deletion order, transaction boundary, and admin-only gating
are settled above.
