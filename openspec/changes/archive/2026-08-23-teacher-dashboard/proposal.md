## Why

The admin dashboard (`admin-dashboard`, shipped) filled the admin branch of
`app/(app)/page.tsx`; the non-admin branch is still the original static
placeholder. A tutor/observer has no at-a-glance view of their own groups —
which need grading, which have a weight problem, when feedback was last sent
— without opening each group individually. This change fills the non-admin
branch with a scoped dashboard: only the data of the groups the signed-in
user tutors or observes.

## What Changes

- Replace the non-admin branch of `app/(app)/page.tsx` with a visual
  dashboard scoped to the signed-in user's own groups (admin branch,
  shipped in `admin-dashboard`, is untouched).
- Data is fetched via `getGroupsForUser(userId)` (existing tutor+observer
  union) and filtered/aggregated server-side — a user never receives another
  user's group data.
- KPI cards: number of groups tutored, total students across those groups,
  aggregate group average (mean of each tutored group's `groupAverage`), and
  count of students marked `promotes`.
- A card per tutored group: name, student count, weight-status badge
  (100% / pending), a percentage-evaluated progress bar (students with a
  complete final score), the group's average, and its last snapshot date;
  clicking the card opens the group.
- Chart: histogram of final scores across the user's own students; when the
  user tutors more than one group, a per-group average bar chart instead
  (or alongside).
- A personalized "pending things" list with links: tutored groups whose
  weights ≠ 100%, students not fully evaluated, students without an email,
  and "it's been N days since you last sent feedback" per tutored group
  (based on `feedback_sends`' latest send per group).
- An observer section (only rendered when the user observes at least one
  group they don't tutor): read-only cards — average + student count, no
  action affordances (no weight badge, no progress bar edit, no quick
  actions), for the groups where the user is an observer only.
- Quick actions: open evaluation (first/most-recently-active tutored group,
  or the group card's own link), send feedback, save a snapshot ("foto") —
  each linking into the existing per-group screens, no duplicated logic.
- Reuses the chart/card primitives built for the admin dashboard
  (`components/dashboard/*`); no new dependency (`recharts` already added).

## Capabilities

### New Capabilities
_(none)_

### Modified Capabilities
- `dashboard`: adds a per-user scoped view (the non-admin branch of the
  landing page) alongside the existing admin-only view. The admin
  requirements added in `admin-dashboard` are unchanged; this only adds new
  requirements for the scoped teacher view.

## Impact

- **Extended module**: `server/modules/dashboard/` gains a scoped variant —
  a service function that takes a `userId`, calls `getGroupsForUser`, and
  composes per-group data via the existing `getMatrix`/`groupAverage`
  (`grades.service`/`grades.calc`), `listSnapshots` (`snapshots.service`),
  and `latestSendAt` (`feedback.repository`) rather than new aggregate SQL —
  this view is small enough (a handful of groups) that per-group calls are
  fine, unlike the admin dashboard's centre-wide aggregates.
- **New/adjusted components**: reuses `KpiCard`/`KpiCardGrid`,
  `DashboardPanel`, `ScoreHistogramChart`/a per-group average variant,
  `SystemHealthPanel`-style "pending things" list — adds a new group-card
  component and an observer-only read-only card variant under
  `components/dashboard/*`.
- **Changed**: `app/(app)/page.tsx` — non-admin branch calls the new scoped
  service and renders the teacher dashboard; admin branch untouched.
- **No schema migration, no new dependency.**
- **Authorization**: every group included is derived from
  `getGroupsForUser(session.user.userId)` — the same tutor/observer union
  already used elsewhere (e.g. the app shell's "els meus grups" nav) — so a
  user only ever sees their own groups' data. No admin-only data is exposed
  on this branch.
- **Out of scope**: any data from groups the user is neither tutor nor
  observer of; centre-wide aggregates (that's the admin dashboard).
