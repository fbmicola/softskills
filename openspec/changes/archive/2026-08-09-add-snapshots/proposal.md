## Why

`CLAUDE.md` / `project.md` specify competency snapshots: a tutor can freeze the
whole group's grades at a moment, browse them by date, and restore them. This is
the reserved "Guardar avaluació actual" header action made real. It gives
teachers a safety net (a point-in-time record before reorganizing weights or
grades) and a way to look back at an evaluation as it stood.

## What Changes

- **New snapshot tables** (migration): a snapshot per (group, date) and its
  frozen grade rows. Saving is **one snapshot per day** — re-saving on the same
  date overwrites that day's snapshot. Each snapshot is a **self-contained
  historical copy**: for every (student × competency) at that moment it stores
  the **grade**, the **weight**, the **catalog competency identity**
  (`competency_id`, for robust identity matching on restore) and the frozen
  **competency name** (for display), so a snapshot renders correctly — and its
  competencies can be compared for restore — even if a competency is later
  renamed, re-weighted, or removed from the group.
- **"Guardar avaluació actual" becomes functional**: the group-dashboard header
  action (currently a reserved placeholder) creates/overwrites today's snapshot
  of the group's current grades and weights.
- **Browse by date**: a list of snapshot dates; clicking one shows the frozen
  matrix (grades, the weights of that moment, and the finals computed from those
  stored weights) read-only.
- **Restore**: restoring a snapshot **overwrites the group's current grades and
  competency weights** with the snapshot's, returning the evaluation to the
  frozen state. Restore requires an in-app confirmation and **advises
  snapshotting the current state first** so nothing is lost. **Restore is blocked
  when the group's current key competencies do not
  match the snapshot's** (by competency identity): in that case, instead of
  restoring, the UI shows which competencies the snapshot holds and states that
  it cannot be restored until the group's competencies match again.
- **Authorization + isolation (per group)**: creating and restoring snapshots
  require `requireGroupWrite` (admin or the group's tutor); viewing the history
  requires `requireGroupRead`; observers are read-only (cannot save or restore).
  Every operation is scoped by the group (a snapshot or student not in the
  request's group is not found). Deleting a group or a student cascades its
  snapshots / snapshot rows away.

**Out of scope**: real xlsx export (its button stays reserved) and the Feedback
tab.

## Capabilities

### New Capabilities
- `snapshots`: point-in-time freezes of a group's grades — the self-contained
  per-(student × competency) copy (grade + weight + competency identity and
  name), one per date (overwrite same day), browse-by-date, restore that
  overwrites current grades only and is **blocked unless the group's current
  competencies match the snapshot's**, per-group authorization, and cascade
  deletion.

### Modified Capabilities
- `group-dashboard`: the header action "Guardar avaluació actual" is no longer a
  reserved inert placeholder — it creates the group snapshot (still labelled
  exactly that, never "foto"), shown only to a group writer.

## Impact

- **New**: `server/db/migrations/0010_create_snapshots.sql` — a `group_snapshots`
  table (`group_id` FK ON DELETE CASCADE, `snapshot_date`, unique per
  `(group_id, snapshot_date)`) and a `snapshot_grades` table (`snapshot_id` FK ON
  DELETE CASCADE, `student_id` FK ON DELETE CASCADE, `competency_id` (catalog
  reference, nullable / `ON DELETE SET NULL`, for identity matching on restore),
  `competency_name` (frozen, for display), `weight`, `grade`).
- **New**: `server/modules/snapshots/*` — repository (create/overwrite a day's
  snapshot from current grades, list dates, read one, restore into current
  grades, all group-scoped, transactional where needed), service, types, schema,
  tests.
- **New**: `app/api/groups/[id]/snapshots/**` route handlers (list, create,
  read one, restore) with the per-group guards.
- **Modified**: the group-dashboard header action wired to create a snapshot; a
  snapshot history + view/restore UI in the Avaluació area; reuse `ConfirmDialog`
  for restore (with the "snapshot first" advice).
- **Reused, unchanged**: `requireGroupRead` / `requireGroupWrite`, the `grades`
  read/calc (for the current state and the historical finals), the grades table,
  and the shared design-system pieces.
- **No impact** on users, auth, or existing migrations.
