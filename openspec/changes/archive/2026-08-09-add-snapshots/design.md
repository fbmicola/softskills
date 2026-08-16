## Context

Grades exist (`grades`, keyed by `student_id × group_competency_id`; final score
derived via the pure `grades.calc`). Weights live in `group_competencies`
(edited as an atomic set summing to 100). The Avaluació tab shows the live
matrix, and the group-dashboard header carries a reserved, inert "Guardar
avaluació actual" action. This change makes that action real: freeze the whole
group's grades at a date, browse by date, and restore. Reused: `requireGroupRead`
/ `requireGroupWrite`, the module layering, the transactional-repo pattern
(`competencies`), and the shared UI pieces. The snapshot rules are from
`CLAUDE.md` / `project.md`. See `proposal.md` for scope.

## Goals / Non-Goals

**Goals:**
- One snapshot per (group, date); re-saving the same day overwrites it.
- A self-contained historical copy per (student × competency): grade, weight,
  catalog `competency_id` (identity) and frozen `competency_name` (display).
- Browse a snapshot by date (read-only historical matrix, finals from the stored
  weights); restore overwrites the group's current grades **and** weights.
- Restore is **blocked unless the group's current competencies match the
  snapshot's** (by identity); otherwise the UI shows the snapshot's competencies
  and explains it cannot restore yet.
- Per-group authorization + isolation; cascade on group/student delete.

**Non-Goals:**
- Real xlsx export, Feedback. Snapshotting anything other than grades (weights
  are captured only for the historical view, not restored).

## Decisions

### 1. Two tables: `group_snapshots` + `snapshot_grades`
Migration `0010_create_snapshots.sql`:
- `group_snapshots`: `id uuid pk`, `group_id uuid NOT NULL REFERENCES groups(id)
  ON DELETE CASCADE`, `snapshot_date date NOT NULL`, `created_at timestamptz
  DEFAULT now()`, `UNIQUE (group_id, snapshot_date)` — the one-per-day identity.
- `snapshot_grades`: `id uuid pk`, `snapshot_id uuid NOT NULL REFERENCES
  group_snapshots(id) ON DELETE CASCADE`, `student_id uuid NOT NULL REFERENCES
  students(id) ON DELETE CASCADE`, `competency_id uuid REFERENCES competencies(id)
  ON DELETE SET NULL`, `competency_name text NOT NULL`, `weight int NOT NULL`,
  `grade numeric(3,1) NOT NULL`.
Deleting a group or student cascades the rows; deleting a catalog competency
(only possible once unassigned) nulls `competency_id` but keeps `competency_name`
for display. The snapshot is otherwise self-contained (no FK to
`group_competencies`, which may be re-weighted or removed after the snapshot).

### 2. Identity matching uses `competency_id`, name is display-only
The "do the group's competencies match the snapshot's?" check and the restore
mapping are done by **catalog `competency_id`**, robust to renames. Frozen
`competency_name` is only for showing a historical/blocked snapshot. Concretely:
- snapshot competency set = the distinct non-null `competency_id`s in its rows;
- current group set = the `competency_id`s currently in `group_competencies` for
  the group;
- they **match** iff the two sets are equal. If any snapshot row has a null
  `competency_id` (its catalog competency was deleted), the snapshot can never
  match again → restore stays blocked (surfaced with the frozen names).
Alternative considered: match by name — rejected, it breaks on renames and is not
a stable identity.

### 3. Creating a snapshot = freeze current grades, transactionally, one per day
"Guardar avaluació actual" writes today's snapshot from the group's **current**
grades and weights:
1. upsert the `group_snapshots` row for `(group_id, today)` (delete-and-recreate,
   or delete its `snapshot_grades` first) so re-saving the same day overwrites;
2. for each current grade in the group (joined `grades` → `group_competencies` →
   `competencies`), insert a `snapshot_grades` row capturing `student_id`,
   `competency_id`, `competency_name`, `weight`, `grade`.
All in one transaction (`connect` → BEGIN → … → COMMIT / ROLLBACK), like the
competencies set-save. Only **graded** cells are frozen; ungraded cells are
simply absent (a restored student is incomplete exactly where they were).

### 4. Reading a snapshot rebuilds the historical matrix with stored weights
Viewing a date returns the frozen rows grouped into a matrix: columns from the
snapshot's distinct competencies (name + stored weight), rows per student with
their stored grades, and finals computed by the **same `grades.calc`** using the
**stored** weights — so the historical finals match what was shown then. This is
read-only regardless of role (still behind `requireGroupRead`).

### 5. Restore overwrites current grades and weights, guarded by matching
`requireGroupWrite`. The service first checks identity matching (Decision 2):
- **No match** → throw a readable Catalan error (e.g. "No es pot restaurar: les
  capacitats del grup no coincideixen amb les de la foto."). The API returns it;
  the UI, which already shows the snapshot's competencies, surfaces the reason
  and does not restore.
- **Match** → within a transaction: (a) set each current `group_competencies`
  weight to the snapshot's stored weight for that competency (matched by
  `competency_id`), and (b) delete the group's current `grades` and re-insert
  from the snapshot, mapping each snapshot row's `competency_id` to the current
  `group_competencies.id`. Both grades and weights end equal to the snapshot's.
  Because restore only proceeds when the competency **sets are equal**, every
  current competency is present in the snapshot (each had at least one grade
  frozen), so its stored weight is available.
Restore requires an in-app confirmation that **advises snapshotting the current
state first**.

### 6. UI: snapshot history in the Avaluació area
- The group-dashboard header "Guardar avaluació actual" (writer-only) calls
  create; it stays labelled exactly that (never "foto").
- A snapshot history (a list of dates) in the Avaluació area: clicking a date
  opens the read-only historical matrix; a **Restaurar** action (writer-only)
  opens a `ConfirmDialog` advising to snapshot first. When the snapshot does not
  match the current competencies, the view shows the snapshot's competencies and
  a plain-Catalan note that it cannot be restored until the group's competencies
  match; the restore action is disabled/blocked.
- Observers see the history and can view snapshots, but no create/restore.

## Risks / Trade-offs

- **[Risk] Restoring into a mismatched group corrupts data** → Mitigation: the
  identity-match guard blocks restore server-side (not just in the UI).
- **[Risk] A deleted catalog competency breaks matching** → Mitigation:
  `competency_id` is `ON DELETE SET NULL`; a null makes the set unequal so
  restore stays blocked, and the frozen name still displays.
- **[Risk] Same-day double save duplicates** → Mitigation: `UNIQUE (group_id,
  snapshot_date)` + overwrite (replace rows) in one transaction.
- **[Risk] First multi-row transactional writes here too** → Mitigation: reuse
  the established `connect`/BEGIN/COMMIT/ROLLBACK pattern; unit-test the matching
  and restore-guard logic (pure where possible).
- **[Note] Weights are restored too** → per the updated rule, restore returns the
  group's grades **and** weights to the frozen state; this is safe because
  matching guarantees every current competency has a stored weight in the
  snapshot.
- **[Risk] The Avaluació matrix could show stale grades after a restore** →
  Mitigation: the matrix cells are **controlled** inputs whose local state is
  reconciled to the server props, so a restore (which refreshes the page data)
  updates the displayed grades and headers rather than keeping pre-restore values.

## Migration Plan

1. Add `0010_create_snapshots.sql` (both tables, FKs, unique); run `db:migrate`.
2. `snapshots` module: types, schema (zod), repository (create/overwrite today's
   snapshot transactionally; list dates; read one; `snapshotCompetencyIds` +
   `currentCompetencyIds` for matching; restore transactionally), a small pure
   `competenciesMatch(a, b)` helper, service (auth-agnostic logic + matching
   guard + isolation), and tests.
3. Route handlers under `app/api/groups/[id]/snapshots/**` (list, create, read,
   restore) with the per-group guards.
4. UI: wire the header action; snapshot history + historical matrix (reuse the
   read-only matrix rendering) + restore with the confirm/advice and the
   blocked-mismatch state.
5. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test`, and `db:migrate`.

Rollback: additive (new tables, module, routes, UI); revert = drop the two
tables and remove the new files + the header wiring.

## Open Questions

- None outstanding. Content (grades + weight + competency identity/name),
  one-per-day overwrite, restore-grades-only, identity-based matching, and the
  restore-blocked-on-mismatch rule are all confirmed.
