## 1. Fix the repository

- [x] 1.1 Rework `replaceGroupCompetencies` in
      `server/modules/competencies/competencies.repository.ts` to a transactional
      diff: read current competency ids; `DELETE` only the removed competencies
      (`WHERE group_id AND competency_id`); `UPDATE` the weight in place for
      competencies that remain (preserving the row id → grades survive); `INSERT`
      the new competencies — all in one transaction

## 2. Tests

- [x] 2.1 `competencies.repository.test.ts`: re-weighting 60/40 → 30/70 preserves
      all of the group's grades (none deleted)
- [x] 2.2 `competencies.repository.test.ts`: removing a competency keeps the other
      competencies' grades and deletes only the removed one's grades
- [x] 2.3 `competencies.repository.test.ts`: adding a competency preserves the
      existing competencies' grades

## 3. Verification

- [x] 3.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`; confirm all
      pass (the three grade-preservation tests included)
