## 1. Repository and service

- [x] 1.1 In `server/modules/snapshots/snapshots.repository.ts`, add
      `deleteSnapshotRow(groupId: string, snapshotId: string): Promise<boolean>`
      running `DELETE FROM group_snapshots WHERE id = $1 AND group_id = $2` and
      returning `(result.rowCount ?? 0) > 0`.
- [x] 1.2 In `server/modules/snapshots/snapshots.service.ts`, add
      `deleteSnapshot(groupId: string, snapshotId: string): Promise<void>` that
      calls `deleteSnapshotRow` and throws `NotFoundError(NOT_FOUND_MESSAGE)`
      when it returns `false`.

## 2. API endpoint

- [x] 2.1 Add a `DELETE` handler to
      `app/api/groups/[id]/snapshots/[snapshotId]/route.ts` (alongside the
      existing `GET`): resolve session, `requireGroupWrite(session?.user, id)`,
      call `deleteSnapshot(id, snapshotId)`, return `204` with no body on
      success, route errors through `errorToResponse`.

## 3. UI: snapshot history panel

- [x] 3.1 In `app/(app)/groups/[id]/snapshots-panel.tsx`, wrap each snapshot
      date entry in a `relative` card container (in place of the bare
      `Button` in the current row).
- [x] 3.2 Add a corner delete control: a ghost `Button` sized down to `size-4`
      (overriding the `icon-xs` base so the circle stays tight around the
      glyph and doesn't cover the date text) with a `size-2.5` lucide `X`
      icon, `absolute -top-1.5 -right-1.5`, destructive styling
      (`text-destructive hover:text-destructive`), `aria-label`/`title`
      "Esborrar foto", rendered only when `canWrite`. Its click handler stops
      propagation so it doesn't also trigger opening the snapshot.
- [x] 3.3 Add `deleting: { id: string; date: string } | null` state; clicking
      the × sets it and opens a `ConfirmDialog` with
      `title="Esborrar la foto"` and a description naming the date ("Segur
      que vols eliminar la foto del {date}?"), `confirmLabel` defaulting to
      "Esborrar".
- [x] 3.4 On confirm, `DELETE /api/groups/${groupId}/snapshots/${deleting.id}`;
      on success, if `view?.id === deleting.id` clear `view` to `null`, close
      the dialog, and `router.refresh()` so the list no longer shows the
      deleted snapshot; on failure, show the existing inline error paragraph
      and keep the dialog state consistent with the other panel actions
      (mirror the `restore` handler's pending/error handling).

## 4. Tests

- [x] 4.1 `snapshots.repository.test.ts`: `deleteSnapshotRow` deletes and
      returns `true` for a snapshot belonging to the group; returns `false`
      (and deletes nothing) for a snapshot under a different group or a
      nonexistent id.
- [x] 4.2 `snapshots.service.test.ts`: `deleteSnapshot` throws `NotFoundError`
      when the repository reports no row deleted; resolves without error and
      calls the repository with `(groupId, snapshotId)` on success (mirror
      the `restoreSnapshot` describe block's `vi.mock` pattern).
- [x] 4.3 Confirm authorization coverage: the route's `requireGroupWrite` call
      is already covered generically by `auth.guards.test.ts` (admin/tutor
      allowed, observer/outsider denied) — no new authorization test needed
      beyond confirming the route wires it correctly.

## 5. Verification

- [x] 5.1 Run `npm run test` and confirm all tests pass. (172/172 pass,
      including 2 new repository tests and 2 new service tests.)
- [x] 5.2 Run `npm run lint`. (clean)
- [x] 5.3 Run `npx tsc --noEmit`. (clean)
- [x] 5.4 Manually verify: as a tutor/admin, delete a snapshot via the × and
      confirm dialog, confirm it disappears from the history and (if it was
      open) the detail view clears; confirm an observer never sees the ×.
      (Confirmed by the user in the running app.)
