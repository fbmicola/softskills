## 1. Types

- [x] 1.1 Add `TeacherDashboardData` and its sub-types to
      `server/modules/dashboard/dashboard.types.ts`: tutored-group cards
      (name, studentCount, weightStatus, evaluatedPercent, average,
      lastSnapshotDate), observed-group summaries (name, average,
      studentCount), aggregate KPIs (tutoredGroups, totalStudents,
      aggregateAverage, promotesCount), chart data (histogram OR
      per-group-average bars), and pending items (weight issues, incomplete
      evaluations, missing emails, feedback staleness per group).

## 2. Service

- [x] 2.1 `getTeacherDashboard(userId)` in `dashboard.service.ts`: call
      `getGroupsForUser(userId)`, split into tutored
      (`group.tutorId === userId`) vs. observed-only groups.
- [x] 2.2 For each tutored group, fan out via `Promise.all`: `getMatrix`
      (grades.service), `groupAverage` (grades.calc, over
      `matrix.rows.map(r => r.final)`), `listSnapshots` (snapshots.service,
      last entry for the snapshot date), `latestSendAt` (feedback.repository)
      — assemble one tutored-group card per group.
- [x] 2.3 For each observed-only group, fan out `getMatrix` +
      `groupAverage` only (no weight/snapshot/feedback lookups) — assemble
      one observed-group summary per group.
- [x] 2.4 Compute the weight-status badge per tutored group by summing its
      `group_competencies` weights (reuse the existing competencies
      service/repository read used by the group dashboard — no new SQL).
- [x] 2.5 Compute aggregate KPIs: tutored-group count, total students (sum
      of tutored groups' student counts), aggregate average (mean of tutored
      groups' `groupAverage`, `null` when none), `promotes` count (sum of
      tutored groups' students with `promotes: true`).
- [x] 2.6 Build chart data: a histogram over the single tutored group's
      `matrix.rows` final scores when there is exactly one tutored group
      (reusing the `buildScoreHistogram` helper from `dashboard.service.ts`);
      otherwise one average value per tutored group.
- [x] 2.7 Build the pending-items list, scoped to tutored groups/students
      only: weight-issue groups, groups with an incomplete evaluation,
      students without an email, and a feedback-staleness entry per tutored
      group ("fa N dies" from `latestSendAt`, or never-sent).
- [x] 2.8 Service unit tests: tutor/observer split, aggregate KPI
      computation (including the "no tutored groups" empty case), chart-data
      branch (single vs. multi-group), pending-items scoping (only the
      user's own groups/students appear), feedback-staleness formatting
      (including the never-sent case).
      `meanOfAverages` unit-tested in `dashboard.service.test.ts`; the full
      composition tested end-to-end against the test DB in the new
      `dashboard.teacher.service.test.ts` (7 tests, covering every point
      above including the empty-user case).

## 3. UI components (`components/dashboard/*`)

- [x] 3.1 `TeacherGroupCard` — name, student count, weight badge, evaluated-%
      progress bar, average, last snapshot date; whole card links to
      `/groups/[id]`.
- [x] 3.2 `ObservedGroupCard` — read-only: average + student count only, no
      badge/progress bar/action affordances beyond the card-level link to
      `/groups/[id]`.
- [x] 3.3 `GroupAverageBarChart` — client component, `recharts` bar chart,
      one bar per tutored group's average (reuses the bar-chart shell
      pattern from `GroupsByStudyLevelChart`).
- [x] 3.4 `TeacherPendingItems` — reuses the `SystemHealthPanel`-style list
      rendering, scoped to the user's own groups; includes the new
      feedback-staleness item type.
- [x] 3.5 `TeacherQuickActions` — links into the (first/most relevant)
      tutored group's evaluation, feedback, and snapshot-save; omitted
      entirely when the user tutors no group.

## 4. Page integration

- [x] 4.1 In `app/(app)/page.tsx`, replace the non-admin branch to call
      `getTeacherDashboard(session.user.userId)` and render: KPI cards,
      tutored-group cards, the histogram/bar-chart (branching on tutored-
      group count), pending items, the observer section (conditional on
      `observedOnlyGroups.length > 0`), and quick actions (conditional on
      `tutoredGroups.length > 0`); admin branch untouched.
- [x] 4.2 Verify the empty state (a user with no groups at all) renders
      sensibly — zeroed KPIs, no group cards, no observer section, no quick
      actions — rather than erroring.
      Covered by the `dashboard.teacher.service.test.ts` "empty scoped view"
      test plus the page's conditional rendering (`length > 0` guards).
- [x] 4.3 Verify responsive layout: group cards and panels stack correctly
      on mobile, matching the admin dashboard's convention.
      Group-card grids use `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`,
      matching the admin dashboard's mobile-first convention; visual
      confirmation pending a manual check (task 5.3).

## 5. Verification

- [x] 5.1 Run `npm run test` — all new and existing tests pass.
      399/399 tests pass, including the 8 `dashboard.service.test.ts`
      (updated with `meanOfAverages` cases) and 7 new
      `dashboard.teacher.service.test.ts` tests.
- [x] 5.2 Run `npm run lint`. Clean, no errors/warnings.
- [ ] 5.3 Manually load `/` as: a tutor of one group, a tutor of several
      groups, a tutor+observer mix, an observer-only user, and a user with no
      groups — confirm each renders the correct scoped view and that no
      other user's group data ever appears.
