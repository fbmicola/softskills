## 1. Database

- [x] 1.1 Add `server/db/migrations/0010_create_snapshots.sql`: `group_snapshots`
      (`id`, `group_id` FK → groups ON DELETE CASCADE, `snapshot_date date NOT
      NULL`, `created_at`, UNIQUE (`group_id`, `snapshot_date`)) and
      `snapshot_grades` (`id`, `snapshot_id` FK → group_snapshots ON DELETE
      CASCADE, `student_id` FK → students ON DELETE CASCADE, `competency_id` FK →
      competencies ON DELETE SET NULL, `competency_name text NOT NULL`, `weight
      int NOT NULL`, `grade numeric(3,1) NOT NULL`)
- [x] 1.2 Run `npm run db:migrate` on a scratch DB; confirm both tables, the FKs
      (cascade + set null), and the unique constraint exist

## 2. Snapshots module

- [x] 2.1 `snapshots.types.ts`: `SnapshotSummary` (id, date), and a
      `SnapshotView` (columns with name+weight, rows per student with grades and
      the final computed from stored weights, plus the snapshot's competency ids)
- [x] 2.2 `snapshots.match.ts` (pure): `competenciesMatch(snapshotIds,
      currentIds)` — set equality by competency id; a null id (deleted
      competency) never matches — with unit tests
- [x] 2.3 `snapshots.repository.ts`: group-scoped SQL —
      `createForToday(groupId)` (transactional: upsert the day's
      `group_snapshots` row, replace its `snapshot_grades` from current grades
      joined `grades`→`group_competencies`→`competencies`), `listDates(groupId)`,
      `getSnapshot(groupId, snapshotId)` (rows + competency ids),
      `currentCompetencyIds(groupId)`, and `restore(groupId, snapshotId)`
      (transactional: set current `group_competencies` weights to the snapshot's,
      then delete current `grades` and re-insert mapping snapshot
      `competency_id` → current `group_competencies.id`)
- [x] 2.4 `snapshots.service.ts`: `createSnapshot`, `listSnapshots`, `viewSnapshot`
      (build the historical matrix via `grades.calc` with stored weights),
      `restoreSnapshot` (guard: NotFound if the snapshot isn't the group's;
      ConflictError with a readable Catalan reason if competencies don't match;
      else restore)
- [x] 2.5 `snapshots.match.test.ts` + `snapshots.service.test.ts` /
      `snapshots.repository.test.ts`: match set-equality and null handling;
      create-overwrites-same-day; per-group isolation; restore blocked on
      mismatch; restore overwrites both grades and weights to match the snapshot;
      cascade on group/student delete

## 3. API

- [x] 3.1 `app/api/groups/[id]/snapshots/route.ts`: `GET` (list dates,
      `requireGroupRead`), `POST` (create/overwrite today, `requireGroupWrite`)
- [x] 3.2 `app/api/groups/[id]/snapshots/[snapshotId]/route.ts`: `GET` (view one,
      `requireGroupRead`)
- [x] 3.3 `app/api/groups/[id]/snapshots/[snapshotId]/restore/route.ts`: `POST`
      (restore, `requireGroupWrite`) → plain-text error on mismatch (409)

## 4. UI

- [x] 4.1 Wire the group-dashboard header "Guardar avaluació actual" (writer-only)
      to `POST` a snapshot; keep the exact label (never "foto")
- [x] 4.2 Snapshot history in the Avaluació area: a list of dates
      (`requireGroupRead`); clicking one opens the read-only historical matrix
      (reuse the matrix rendering with stored grades/weights/finals)
- [x] 4.4 Make the Avaluació matrix cells controlled and reconcile local state to
      the server props, so a restore (which refreshes the page data) updates the
      displayed grades/weights instead of keeping pre-restore values
- [x] 4.3 Restore (writer-only) via `ConfirmDialog` advising to snapshot the
      current state first; when the snapshot's competencies don't match the
      group's, show the snapshot's competencies and a plain-Catalan note that it
      cannot be restored until they match (restore blocked); observers see the
      history/view but no create/restore

## 5. Verification

- [x] 5.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass (matching + restore-guard coverage is the priority)
- [x] 5.2 Manually verify at phone/tablet/desktop widths: save a snapshot; save
      again same day overwrites; browse a date read-only with historical finals;
      restore overwrites grades (weights unchanged) with the "snapshot first"
      advice; a mismatched snapshot is blocked and shows its competencies;
      observers cannot save/restore
