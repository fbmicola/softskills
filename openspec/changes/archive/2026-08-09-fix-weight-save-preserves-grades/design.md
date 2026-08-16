## Context

`group_competencies` assigns catalog competencies to a group with a weight;
`grades` reference `group_competencies(id)` with `ON DELETE CASCADE`. The group's
weight set is saved atomically via `replaceGroupCompetencies`, which today does
`DELETE FROM group_competencies WHERE group_id = $1` then re-inserts every row.
Those inserts create **new ids**, so the cascade wipes every grade — even a
pure re-weight. The service still validates the set (sum 100, no duplicates, ids
exist) before calling the repository; that is unchanged. See `proposal.md`.

## Goals / Non-Goals

**Goals:**
- Saving weights preserves the grades of competencies that remain in the set.
- Re-weighting alone deletes no grades; only a removed competency's grades go.
- Keep the single-transaction, whole-set save and the sum-to-100 validation.

**Non-Goals:**
- Changing the weight invariant, the atomic-set contract, the API, or the UI.
- Any migration.

## Decisions

### 1. Diff the set in one transaction, preserving kept rows' ids
Rework `replaceGroupCompetencies(groupId, items)` to, within one transaction:
1. read the group's current rows (`SELECT competency_id FROM group_competencies
   WHERE group_id = $1`) into a set of existing competency ids;
2. **delete** only the rows whose `competency_id` is not in the desired set
   (`DELETE ... WHERE group_id AND competency_id = $2`) — their grades cascade,
   which is intended;
3. for each desired item: if its `competency_id` already exists, **update** the
   weight in place (`UPDATE ... SET weight WHERE group_id AND competency_id`),
   preserving the row id so the grades keyed on it survive; otherwise **insert**
   a new row.

Because kept rows keep their id, `grades.group_competency_id` stays valid and no
grade is touched for a competency that remains. The `UNIQUE (group_id,
competency_id)` constraint makes "exists?" a clean per-competency check.

Alternative considered: `INSERT ... ON CONFLICT (group_id, competency_id) DO
UPDATE SET weight` for the upsert plus a delete of the removed ones — equivalent
and also preserves ids; the explicit exists-check is chosen for clarity and to
avoid relying on the conflict target, but either is acceptable. The delete-all +
re-insert approach is rejected: it is the bug.

### 2. Validation stays in the service, before the write
`saveGroupSet` continues to validate the whole set (empty ok; else sum === 100,
weights 1–100, no duplicate competency ids, all ids exist) before invoking the
repository. The repository change is purely how the set is persisted.

## Risks / Trade-offs

- **[Risk] A subtle diff bug could still drop grades** → Mitigation: three
  repository tests assert grade preservation for re-weight, remove, and add.
- **[Trade-off] Per-item statements vs one bulk statement** → the set is tiny
  (a handful of competencies per group); clarity over micro-optimization, and it
  stays in one transaction.

## Migration Plan

1. Rework `replaceGroupCompetencies` to the transactional diff.
2. Add the three repository tests (re-weight preserves all grades; remove keeps
   others and drops only the removed; add preserves existing).
3. Verify `npm run lint`, `npx tsc --noEmit`, `npm run test`.

Rollback: revert the repository function; no schema or data change involved.

## Open Questions

- None. The fix is a localized, well-specified repository change.
