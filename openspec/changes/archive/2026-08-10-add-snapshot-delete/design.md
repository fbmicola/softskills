## Context

`snapshots-panel.tsx` currently renders each snapshot date as a flat row of
plain `Button`s (one per date, no card chrome). Selecting one loads its
read-only matrix below via `GET /api/groups/[id]/snapshots/[snapshotId]`. The
route file at `app/api/groups/[id]/snapshots/[snapshotId]/route.ts` exports
only `GET` today; a sibling `restore/route.ts` handles the POST restore. The
service layer (`snapshots.service.ts`) already has
`snapshotBelongsToGroup(groupId, snapshotId)` for the same group-scoping check
`restoreSnapshot` uses, and the repository already knows how to look up a
snapshot by `(id, groupId)`. `ConfirmDialog` and the destructive icon-button
pattern (`variant="ghost"`, `size="icon"`, `text-destructive`, lucide icon,
`aria-label`/`title`) are established elsewhere (e.g. `students-manager.tsx`'s
student delete).

## Goals / Non-Goals

**Goals:**
- Let a group writer delete a snapshot from the history, confirmed via
  `ConfirmDialog`, mentioning the snapshot's date.
- Restyle each snapshot date entry as a small card/cell so a corner × control
  has somewhere to sit — today's plain `Button` row has no card surface.
- Reuse the existing group-scoping check rather than duplicating the
  belongs-to-group query.

**Non-Goals:**
- No change to snapshot creation, browsing, or restore behavior.
- No bulk/multi-select delete — one snapshot at a time.
- No soft delete or undo; this follows the project's hard-delete convention
  (confirmation is the safeguard, per CLAUDE.md).

## Decisions

### Repository: a narrow `deleteSnapshot`, no new belongs-check
Add `deleteSnapshotRow(groupId, snapshotId): Promise<boolean>` to
`snapshots.repository.ts`:
```sql
DELETE FROM group_snapshots WHERE id = $1 AND group_id = $2
```
returning whether a row was deleted (`rowCount > 0`). Scoping by `group_id` in
the same query is simpler and equally safe as a separate
`snapshotBelongsToGroup` pre-check + delete — one round trip instead of two,
and the "not found" result is derived directly from `rowCount`. The service
wraps this: `rowCount === 0` → `NotFoundError`. `snapshot_grades` cascades via
the existing `ON DELETE CASCADE` (`0010_create_snapshots.sql`) — no explicit
child delete needed.

### Service: `deleteSnapshot(groupId, snapshotId)`
```
export async function deleteSnapshot(groupId: string, snapshotId: string): Promise<void> {
  const deleted = await deleteSnapshotRow(groupId, snapshotId);
  if (!deleted) throw new NotFoundError(NOT_FOUND_MESSAGE);
}
```
Reuses the module's existing `NOT_FOUND_MESSAGE` constant (same Catalan
message already used by `viewSnapshot`/`restoreSnapshot` for a missing/foreign
snapshot) for consistency.

### Route: add `DELETE` to the existing `[snapshotId]/route.ts`
Same file as the existing `GET`, guarded by `requireGroupWrite` (not
`requireGroupRead`, since this is destructive):
```
export async function DELETE(_request: Request, { params }: Params) {
  const session = await getServerSession(authOptions);
  try {
    const { id, snapshotId } = await params;
    await requireGroupWrite(session?.user, id);
    await deleteSnapshot(id, snapshotId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return errorToResponse(error);
  }
}
```
Mirrors the 204-no-body convention already used by the student-delete route.

### UI: snapshot dates become cards with a corner delete control
Each snapshot entry moves from a bare `Button` to a small `relative`-positioned
wrapper: the existing date `Button` fills the card, and — only when
`canWrite` — a ghost `Button` sized down to `size-4` (overriding the
`icon-xs` base) with a `size-2.5` lucide `X` icon sits `absolute -top-1.5
-right-1.5`, styled destructive (matches the red-× ask and the project's
existing destructive icon-button convention). The circle is kept tight around
the glyph and pulled in closer to the corner than a default icon-button size
would sit, so it doesn't overlap the date text next to it. Clicking it stops
propagation (so it doesn't also trigger `openSnapshot`), opens `ConfirmDialog`
with `title="Esborrar la foto"` and a date-specific description ("Segur que
vols eliminar la foto del {date}?"). On confirm: `DELETE` the endpoint: on
success, if the deleted snapshot was the currently open `view`, clear it
(`setView(null)`) so the panel doesn't show a stale/now-nonexistent snapshot,
then `router.refresh()` so the parent re-fetches `snapshots` and the deleted
card disappears. On failure, show the existing inline error paragraph.
Observers (`canWrite === false`) never render the × at all — the prop is
already threaded into this component.

### Local delete-confirmation state
One `{ id, date } | null` piece of state (e.g. `deleting`) drives both which
card shows a pending state and the `ConfirmDialog`'s description — mirrors
`students-manager.tsx`'s `deleting` pattern rather than a boolean +
separately-tracked target id.

## Risks / Trade-offs

- **[Risk]** Deleting the snapshot currently open in the read-only view below
  the list, without clearing `view`, would leave stale data on screen
  referencing a now-deleted id → **Mitigation**: explicitly `setView(null)`
  when the deleted id matches `view?.id`, covered by the design above.
- **[Trade-off]** The delete-scoped `DELETE ... WHERE id = $1 AND group_id =
  $2` folds the group-ownership check into the delete itself instead of a
  separate `snapshotBelongsToGroup` call (as `restoreSnapshot` does) →
  accepted: one query, same 404-on-mismatch outcome, no behavior difference.
