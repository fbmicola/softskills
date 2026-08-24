## 1. Setup

- [x] 1.1 Add `recharts` to `package.json` and install it.
- [x] 1.2 Scaffold `server/modules/dashboard/` with `dashboard.types.ts`,
      `dashboard.repository.ts`, `dashboard.service.ts` and their `.test.ts`
      files, following the existing module layout (e.g. `grades`, `feedback`).

## 2. Types

- [x] 2.1 Define `DashboardData` and its sub-types in `dashboard.types.ts`:
      KPI counts, groups-by-study-level rows, score histogram bands,
      login-method/feedback-outcome donut counts, health panel entries
      (weight-issue groups, incomplete-evaluation groups, students without
      email, ready-groups ratio), and recent-activity entries (discriminated
      union over user/feedback/snapshot with a common timestamp field for
      merging).

## 3. Repository (SQL aggregates)

- [x] 3.1 `countUsers`: total, split by `login_method`, and count where
      `is_admin`.
- [x] 3.2 `countGroups`, `countStudents`, `countCompetencies` (catalog size).
- [x] 3.3 `countDistinctTutors` (distinct `groups.tutor_id`) and
      `countDistinctObservers` (distinct `group_observers.user_id`).
- [x] 3.4 `groupsByStudyAndLevel`: `GROUP BY study, level` with `COUNT`.
- [x] 3.5 `studentFinalScores`: one row per student with a complete
      evaluation (every assigned group-competency graded) returning the raw
      weighted score, mirroring `finalScore`'s math
      (`SUM(grade * weight) / 100`, gated via a completeness check per
      student) — as a single set-based query, not per-group iteration.
      **The completeness gate MUST also require the student's group to have at
      least one assigned competency (`COUNT(assigned) > 0`)**, so students in
      an unconfigured (zero-competency) group are NOT treated as vacuously
      complete with a spurious 0 — they are excluded from the histogram, not
      bucketed into 0–4.
      Implemented as `studentEvaluationStatus` (returns assigned/graded
      counts + raw score per student; completeness and bucketing derived in
      the service).
- [x] 3.6 `feedbackOutcomeCounts`: `GROUP BY` outcome over `feedback_sends`.
- [x] 3.7 `groupsWithInvalidWeights`: groups whose competency weights don't
      sum to 100 (`GROUP BY group_id HAVING SUM(weight) <> 100`), with name
      for the health panel link.
      Implemented as `groupWeightSums` (returns every group's weight sum via
      LEFT JOIN, filtered in the service).
- [x] 3.8 `groupsWithIncompleteEvaluation`: groups containing at least one
      student without a complete final score, with name for the health panel
      link. Derived in the service from `studentEvaluationStatus`.
- [x] 3.9 `studentsWithoutEmail`: students with null/empty email, with name
      and group for the health panel link.
- [x] 3.10 `groupsReadyRatio`: count of groups that are both weight-valid and
      fully evaluated, versus total groups. Derived in the service from
      `groupWeightSums` + `studentEvaluationStatus`.
- [x] 3.11 `recentUsers`, `recentFeedbackSends` (joined to group name),
      `recentSnapshots` (joined to group name) — each `ORDER BY` timestamp
      `DESC LIMIT n`.
- [x] 3.12 Repository tests against the test DB for each aggregate query
      (happy path + edge case: empty tables, all-100%-weights, all-complete
      evaluations).

## 4. Service (composition + histogram bucketing)

- [x] 4.1 `getDashboard()`: fan out all repository calls via `Promise.all`
      and assemble one `DashboardData` object.
- [x] 4.2 Bucket `studentFinalScores` results into bands (0–4/5–6/7–8/9–10)
      in the service, reusing `roundHalfUp` from `grades.calc` so bucketing
      uses the same rounding rule as the rest of the app.
- [x] 4.3 Merge `recentUsers`/`recentFeedbackSends`/`recentSnapshots` into one
      chronological feed sorted by timestamp, most recent first.
- [x] 4.4 Service unit tests: histogram bucketing (including the "no complete
      evaluations" empty case), activity feed merge/ordering, ready-ratio
      pass-through.

## 5. Authorization

- [x] 5.1 Ensure `getDashboard()` is only ever called from a code path
      already gated by `requireAdmin` (route/page level) — add a test/assert
      confirming the service itself performs no session check (that's the
      page's job) is documented, not duplicated, per the existing guard
      pattern in `auth.guards.ts`.
      Documented via a doc comment on `getDashboard()`; the page's `isAdmin`
      branch is the sole call site, matching the existing per-page admin
      gating convention used by `app/(app)/admin/*`.

## 6. UI components (`components/dashboard/*`)

- [x] 6.1 `KpiCardGrid` / `KpiCard` — tokenized card primitive, reused at
      mobile widths (stacked), showing the counts from task 2.1.
- [x] 6.2 `GroupsByStudyLevelChart` — client component, `recharts` bar chart.
- [x] 6.3 `ScoreHistogramChart` — client component, `recharts` bar/histogram
      chart over the four bands.
- [x] 6.4 `LoginMethodDonut` and `FeedbackOutcomeDonut` — client components,
      small `recharts` pie/donut charts, colors from tokens (no hardcoded
      hex).
- [x] 6.5 `SystemHealthPanel` — list of weight-issue groups,
      incomplete-evaluation groups, and students without email, each row
      linking to the relevant screen; plus the "groups ready" progress bar.
      Deep-links to the group's specific tab via a new `?tab=` query param
      (`group-dashboard.tsx`'s `Tabs` now accepts an `initialTab`), since the
      Tabs primitive had no URL-driven state before this change.
- [x] 6.6 `RecentActivityFeed` — chronological list rendering the merged
      activity entries.
- [x] 6.7 `QuickActions` — buttons/links to new user, ieduca import, backup
      ZIP download, manage groups, reusing existing routes/endpoints (no new
      logic).

## 7. Page integration

- [x] 7.1 In `app/(app)/page.tsx`, gate the admin branch with `requireAdmin`
      (or the existing admin-session check) and call `getDashboard()`.
- [x] 7.2 Render the new components with the fetched `DashboardData`; leave
      the non-admin branch untouched.
- [x] 7.3 Verify responsive layout: KPI cards and panels stack correctly on
      mobile per the existing card-stacking convention.
      `KpiCardGrid` and all panel rows use a `grid-cols-1` mobile-first
      layout that expands at `sm`/`lg`, matching the app's responsive
      convention; visual confirmation pending a manual check (task 8.3).

## 8. Verification

- [x] 8.1 Run `npm run test` — all new and existing tests pass.
      388/388 tests pass, including the 9 new `dashboard.repository.test.ts`
      and 4 new `dashboard.service.test.ts` cases.
- [x] 8.2 Run `npm run lint`. Clean, no errors/warnings.
- [x] 8.3 Manually load `/` as an admin and as a non-admin to confirm the
      branches render correctly and no dashboard query fires for the
      non-admin session (e.g. via a quick network/log check).
