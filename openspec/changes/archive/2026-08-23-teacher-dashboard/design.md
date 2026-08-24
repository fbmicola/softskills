## Context

`admin-dashboard` (shipped) filled the admin branch of `app/(app)/page.tsx`
with a centre-wide dashboard and introduced `server/modules/dashboard/` plus
`components/dashboard/*`. The non-admin branch is still the original static
placeholder. This change fills it in with a dashboard scoped to the signed-in
user's own groups — the same landing page, a second, much smaller data view.

## Goals / Non-Goals

**Goals:**
- Reuse `getGroupsForUser(userId)` (already used by the app shell's "els meus
  grups" nav) as the sole source of which groups are in scope — a tutor's own
  groups plus any groups they observe. No new query duplicates that
  membership logic.
- Reuse the existing per-group building blocks (`getMatrix`, `groupAverage`,
  `listSnapshots`, `latestSendAt`) rather than new centre-wide SQL — this
  view's data set is small (one user's handful of groups), so per-group
  service calls are the right cost/complexity trade-off here, unlike the
  admin dashboard's set-based aggregates over the whole centre.
- Visually and structurally consistent with the admin dashboard: same
  `KpiCard`/`DashboardPanel`/chart primitives, same tokens, same mobile
  card-stacking convention.
- Clearly separate tutor groups (full card: weight badge, progress bar,
  action links) from observer-only groups (read-only summary, no actions),
  since the two roles carry different capabilities everywhere else in the
  app.

**Non-Goals:**
- Centre-wide data — that's the admin dashboard's job, not duplicated here.
- New aggregate SQL in `dashboard.repository.ts` for this view — the scoped
  view composes existing per-group service functions instead.
- Any change to the admin dashboard's existing behavior or requirements.

## Decisions

- **New service function `getTeacherDashboard(userId)` in
  `server/modules/dashboard/dashboard.service.ts`**, alongside the existing
  `getDashboard()`. It calls `getGroupsForUser(userId)`, splits the result
  into tutored (`group.tutorId === userId`) and observed-only groups, then
  for each tutored group calls `getMatrix(groupId)` (already returns rows,
  `completeCount`/`totalCount`, and per-student `final`), `groupAverage`, and
  `listSnapshots(groupId)` (for the last snapshot date) plus
  `latestSendAt(groupId)` from `feedback.repository` (for the "days since
  last feedback" pending item) — all fanned out with `Promise.all` per group
  and across groups. Observed-only groups only need `getMatrix` (for average
  + student count), skipping weight/snapshot/feedback lookups since the
  observer view has no actions tied to them.
- **No new SQL aggregate functions in `dashboard.repository.ts`.** The
  admin dashboard's repository stays focused on centre-wide `COUNT`/
  `GROUP BY` aggregates; this view is deliberately a composition of already-
  existing, already-tested per-group functions (`grades.service`,
  `grades.calc`, `snapshots.service`, `feedback.repository`), keeping SQL out
  of the dashboard module for this feature entirely.
- **Types**: a new `TeacherDashboardData` type (tutored group cards list,
  observed group summaries list, aggregate KPIs, histogram/per-group-average
  chart data, pending-items list) in `dashboard.types.ts`, separate from
  `DashboardData` — the two views share no data shape, only presentation
  components.
- **Chart choice**: histogram of the user's own students' final scores when
  they tutor exactly one group (same `ScoreHistogramChart` component as the
  admin dashboard, reused as-is); a **per-group average bar chart** (a new,
  small variant reusing the same bar-chart shell as
  `GroupsByStudyLevelChart`) when they tutor more than one group — one bar
  per group's average, more actionable at a glance than one merged histogram
  across groups with different weight formulas.
- **Group card is a new component** (`components/dashboard/teacher-group-card.tsx`),
  not a reuse of the admin health-panel list item — it needs richer per-group
  content (name, student count, weight badge, evaluated-% progress bar,
  average, last snapshot date) and is a clickable card linking to
  `/groups/[id]`, matching the "click → opens the group" requirement.
- **Observer section renders conditionally** — only when
  `observedOnlyGroups.length > 0` — and uses a lighter-weight read-only card
  (average + student count only), reusing `DashboardPanel` for the section
  wrapper but a distinct, simpler card component with no link-driven actions
  beyond the implicit "click card → open group" (read-only there too, since
  `requireGroupRead` already governs write access inside the group page).
- **Pending items reuse the `SystemHealthPanel`-style list rendering**
  (icon + title + linked items), scoped to only the signed-in tutor's own
  groups/students, plus a new "feedback staleness" item type
  (`latestSendAt` per tutored group, formatted as "fa N dies" or "mai" when
  null) that the admin dashboard's health panel does not have.
- **Quick actions** link to the user's own first/most relevant tutored
  group's Avaluació tab, Feedback tab, and a "save snapshot" action — reusing
  the existing per-group routes/dialogs, not new logic. When the user tutors
  no groups (observer-only), quick actions are omitted (nothing to act on).

## Risks / Trade-offs

- [Risk] Per-group `Promise.all` fan-out (`getMatrix` + `listSnapshots` +
  `latestSendAt` per tutored group) does N×3 queries instead of one
  set-based query → Mitigation: acceptable at this scale — a single tutor
  realistically has a handful of groups, not hundreds; the admin dashboard
  already establishes the set-based pattern for genuinely centre-wide data,
  and reusing tested per-group functions here avoids duplicating grading
  logic in a new SQL query. Revisit only if a user tutoring many dozens of
  groups becomes a real scenario.
- [Risk] Two dashboard data shapes (`DashboardData`, `TeacherDashboardData`)
  in one module could get confusing → Mitigation: keep them as clearly
  separate named types and service functions (`getDashboard` vs.
  `getTeacherDashboard`), each with its own doc comment stating who calls it.
- [Trade-off] The per-group average bar chart (multi-group case) and the
  histogram (single-group case) are two different visualizations depending
  on tutored-group count, which adds a small branch in the page — accepted
  because a single merged histogram across groups with different weight
  formulas would be less actionable than either a distribution (one group)
  or a per-group comparison (several groups).

## Migration Plan

No schema migration, no new dependency. Deploy steps:
1. Add `getTeacherDashboard(userId)` and its types to the existing
   `server/modules/dashboard/` module.
2. Add `components/dashboard/teacher-group-card.tsx`,
   `components/dashboard/observed-group-card.tsx`, and a per-group average
   bar chart variant.
3. Replace the non-admin branch of `app/(app)/page.tsx` to call
   `getTeacherDashboard(session.user.userId)` and render the new components;
   admin branch untouched.
4. No rollback complexity — read-only, nothing written.

## Open Questions

None outstanding — behavior is fully determined by the existing
tutor/observer role model and the widget list in the proposal.
