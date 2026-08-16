## Why

A group's snapshot history has no way to remove a mistaken or unwanted entry
(e.g. an accidental "Guardar avaluació actual" on the wrong day). Tutors and
admins need to be able to delete a snapshot from the history, the same way
other destructive actions in the app work: an explicit icon action with an
in-app confirmation, never silent.

## What Changes

- Add a delete action to each snapshot card in the group's photo history
  (Avaluació area): a red × in the card's top-right corner.
- Clicking it opens an in-app `ConfirmDialog` ("segur que vols eliminar la
  foto del [data]?"); the snapshot is deleted only on confirmation — never on
  the bare click.
- After a confirmed delete, the history list refreshes to no longer show that
  snapshot.
- Add `DELETE /api/groups/[id]/snapshots/[snapshotId]`, gated by
  `requireGroupWrite` (admin or the group's tutor only). Group-scoped: a
  snapshot that doesn't belong to the group in the URL is treated as not
  found (404), consistent with the rest of the `snapshots` capability.
- Deleting the `group_snapshots` row cascades to its `snapshot_grades` rows via
  the existing `ON DELETE CASCADE` — no new cascade logic needed.
- The delete (×) control is not shown to observers; the endpoint enforces the
  same restriction independently, so hiding the control is a UX nicety, not
  the security boundary.

## Capabilities

### New Capabilities
(none)

### Modified Capabilities
- `snapshots`: adds a requirement that a group writer can delete a snapshot
  from the history, with a required in-app confirmation; observers cannot.

## Impact

- **New**: `DELETE` handler on
  `app/api/groups/[id]/snapshots/[snapshotId]/route.ts` (the route file
  already exists for restore; this adds the `DELETE` method), a
  `deleteSnapshot` service/repository function in
  `server/modules/snapshots`.
- **Modified**: `app/(app)/groups/[id]/snapshots-panel.tsx` — add the ×
  control per card, wire it to `ConfirmDialog`
  (`components/confirm-dialog.tsx`) and the new endpoint, refresh the list on
  success.
- **No migration**: `group_snapshots` → `snapshot_grades` cascade already
  exists in the schema.
- **Out of scope**: anything else about snapshots (creation, browsing,
  restore) — unchanged by this change.
