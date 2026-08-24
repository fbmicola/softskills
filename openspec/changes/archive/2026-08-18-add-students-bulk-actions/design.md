## Context

`DataTable` (`components/data-table.tsx`) already owns search → sort →
paginate, plus the desktop table / mobile card duality, for every management
screen (users, groups, students, competency catalog). It currently has no
concept of row selection. The students list
(`app/(app)/groups/[id]/students-manager.tsx`) already has a per-row delete
(`DELETE /api/groups/[id]/students/[studentId]`, `requireGroupWrite`) and an
admin-only bulk-move-of-promoted-students action from the previous change,
which already calls the generic `POST /api/groups/[id]/students/move`
endpoint. This change adds free multi-selection to `DataTable` and wires two
bulk actions (move, delete) to it on the students list.

## Goals / Non-Goals

**Goals:**
- Opt-in row selection on `DataTable`: a checkbox column, a header
  "select all / none" checkbox (tri-state: checked / unchecked /
  indeterminate), controlled by the consumer via `selectedKeys` +
  `onSelectedKeysChange` props.
- Selection survives search/sort/page changes (kept by `rowKey`, not by page
  position) with an explicit "esborra selecció" affordance, and is cleared
  automatically after a bulk action succeeds.
- A bulk-actions bar on the students list, shown once ≥1 row is selected, with
  "Moure a un altre grup" (admin-only, reuses the existing move endpoint) and
  "Esborrar" (group-writer, new bulk-delete endpoint), both behind an in-app
  `ConfirmDialog`.
- No existing `DataTable` consumer changes behavior: selection props are all
  optional and the table renders exactly as before when omitted.

**Non-Goals:**
- No change to the existing move endpoint or its authorization.
- No new roles/permissions — bulk actions reuse `requireAdmin` /
  `requireGroupWrite` exactly as their per-row equivalents.
- No selection persistence across a full page reload (client state only, like
  the rest of `DataTable`'s search/sort/page state).
- No bulk edit (only move and delete are in scope).

## Decisions

- **Selection scope: the current filtered+sorted result set, not just the
  visible page.** The header checkbox toggles selection across every row
  matching the current search (all pages), not only `pageRows`. Rationale:
  bulk move/delete are exactly the operations where an admin wants "everyone
  matching this filter," and scoping to one page would silently under-select
  after a search narrows the list to more rows than fit on a page. The
  indeterminate state reflects "some, but not all, of the *filtered* rows are
  selected" — the header re-evaluates against `filtered`/`sorted` (post
  filter+sort, pre-paginate), consistent with the existing filter→sort→
  paginate pipeline (`data-table.utils.ts`).
- **State is controlled, not internal.** `DataTable` accepts
  `selection?: { selectedKeys: Set<string>; onSelectedKeysChange: (keys:
  Set<string>) => void }`. Consumer (here, `StudentsManager`) owns the
  `Set<string>` of selected `rowKey`s in its own `useState`. Keeping selection
  by key (not row reference or index) is what makes "survive search/sort/
  page" free: the set doesn't change when the visible rows reorder or filter,
  only the checkboxes' checked state (derived from membership) does.
  `DataTable` never prunes the set itself — a key for a row that's since been
  filtered out simply renders unchecked while still counted as selected by
  the consumer, matching "recommended: keep by rowKey" from the proposal.
- **"Esborra selecció"** is a small text/icon action rendered by `DataTable`
  itself next to the header checkbox once `selectedKeys.size > 0` (calls
  `onSelectedKeysChange(new Set())`), so every future selection-enabled screen
  gets it for free rather than each consumer reimplementing it.
- **Mobile**: each stacked card gets its own checkbox (top-left of the card,
  next to/above the existing label+value pairs), driving the same
  `selectedKeys` set — one selection model, two renderings, matching how sort
  already works (`Ordena per…` vs header clicks).
- **Bulk-actions bar lives in the consumer, not in `DataTable`.** `DataTable`
  only provides selection *state and the checkbox UI*; what to do with a
  selection (which actions, their labels, their authorization) is entirely
  screen-specific, so `StudentsManager` renders its own "Amb l'alumnat
  seleccionat…" bar above the table when `selectedIds.size > 0`, mirroring how
  `toolbar` is already consumer-owned.
- **Bulk move reuses `POST /api/groups/[id]/students/move` unchanged** —
  same body shape (`{ studentIds, destinationGroupId }`), same
  `requireAdmin` guard, same `ConfirmDialog` copy pattern as the
  promoted-students move. No backend change; only the students-manager UI
  now has two ways to produce a `studentIds` array (promoted-only vs
  free-selected).
- **New bulk-delete endpoint, not N sequential single-deletes over HTTP.**
  `POST /api/groups/[id]/students/bulk-delete` with `{ studentIds: string[] }`,
  `requireGroupWrite`. Chosen over reusing the per-student `DELETE` endpoint
  in a client-side loop because: (a) it can be one transaction (all-or-
  nothing, matching the move endpoint's semantics and the project's
  transactional bulk-write convention), and (b) it avoids N round-trips and N
  independent partial-failure states the UI would otherwise have to reconcile.
- **Bulk-delete repository implementation: a single `DELETE ... WHERE id =
  ANY($1) AND group_id = $2`, not a loop of the existing single-row `remove`.**
  The existing cascades (`ON DELETE CASCADE` from `students` to `grades`,
  `snapshot_grades`, and the photo columns living on the row itself) already
  handle cleanup per student with plain SQL — a set-based delete gets that for
  free in one statement instead of N. The origin-membership check
  (`group_id = $2` in the same statement) is what makes this safe without a
  separate pre-check: **`DELETE FROM students WHERE id = ANY($1) AND group_id
  = $2` returning the deleted ids**, then comparing `rowCount` to
  `studentIds.length` — if they don't match, some id didn't belong to the
  group, and the service rejects with a `ValidationError` and rolls back
  (still wrapped in an explicit transaction for symmetry with `moveStudents`
  and so a future extra step doesn't accidentally split it into two
  statements without protection).
- **UI**: "Moure a un altre grup" only renders in the bulk-actions bar when
  `isAdmin` (same prop already threaded from the previous change); "Esborrar"
  renders whenever `canWrite`. Confirming either action clears
  `selectedKeys` and calls `router.refresh()`.

## Risks / Trade-offs

- **[Risk]** Selecting "all filtered rows" across pages could surprise a user
  who only meant to select what's visible if the page-size hides most of the
  filtered set. → **Mitigation**: the header checkbox's own label/tooltip
  states it selects all matching rows, not just the page, and the selected
  count is shown in the bulk-actions bar ("N alumnes seleccionats") so the
  scope is always visible before confirming an action.
- **[Risk]** A single `DELETE ... WHERE id = ANY(...) AND group_id = ...`
  silently drops rows that don't match (no error) instead of `remove()`'s
  boolean-per-row semantics. → **Mitigation**: the service compares
  `rowCount` to the requested count and rejects the whole request in a
  `ValidationError` when they differ, so cross-group ids never partially
  succeed.
- **[Trade-off]** Adding selection to `DataTable` grows a primitive used by
  four screens. → **Mitigation**: fully opt-in (`selection` prop undefined ⇒
  no checkbox column, no behavior change), so it stays a pure additive change
  by construction — the existing users/groups/competency screens are
  untouched.

## Migration Plan

Additive only: new `DataTable` props, new bulk-actions bar, new bulk-delete
endpoint/service/repository function. No schema changes, no migration. Nothing
to roll back beyond reverting the change.

## Open Questions

None outstanding — selection scope (filtered set vs. page), the controlled-
state shape, and the bulk-delete SQL strategy are settled above.
