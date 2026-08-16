## Why

Saving a group's competency weights currently **destroys all of the group's
grades** — a data-loss bug. `replaceGroupCompetencies` deletes every
`group_competencies` row for the group and re-inserts new rows with new ids;
because `grades.group_competency_id` is `ON DELETE CASCADE`, every grade is
cascaded away, even when the writer only re-weighted existing competencies
(added/removed nothing). A tutor adjusting a weight would silently lose the whole
group's grades.

## What Changes

- **`replaceGroupCompetencies` becomes a transactional diff** instead of
  delete-all + re-insert:
  - competencies that **remain** (same `competency_id`) → `UPDATE` the weight
    in place (`WHERE group_id AND competency_id`), **preserving the row id** so
    the grades attached to it survive;
  - **new** competencies → `INSERT`;
  - **removed** competencies → `DELETE` only those rows (their grades cascade
    away, which is correct).
- All within the **same transaction**, and the **sum-to-100 validation** is
  unchanged (still enforced in the service before the write).

**Out of scope**: any behavior change to the weight invariant, the atomic
set-save contract, or the UI. No migration.

## Capabilities

### Modified Capabilities
- `competencies`: the "A group's competencies are edited and saved as one atomic
  set" requirement gains the invariant that saving **preserves the grades of the
  competencies that remain** — re-weighting alone never deletes any grade — and
  that only a **removed** competency's grades are deleted.

## Impact

- **Modified**: `server/modules/competencies/competencies.repository.ts` —
  `replaceGroupCompetencies` reworked to a diff (update-in-place / insert / delete
  only removed) within one transaction.
- **New tests**: `competencies.repository.test.ts` — (1) re-weighting 60/40 →
  30/70 preserves all grades; (2) removing a competency preserves the others'
  grades and deletes only its own; (3) adding a competency preserves existing
  grades.
- **No impact** on the service validation, the API, the UI, the data model, or
  migrations.
