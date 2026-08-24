## Why

Today `app/(app)/page.tsx` (the landing page after login) is an empty
placeholder for everyone, admin included. An admin has no at-a-glance view of
the centre's state — user/group/student counts, grading progress, or data
issues (broken weights, incomplete evaluations) are only discoverable by
navigating into each screen one at a time. This change replaces the admin
branch of that placeholder with a real visual dashboard.

## What Changes

- Replace the admin branch of `app/(app)/page.tsx` with a visual, server-
  aggregated dashboard (the non-admin/teacher branch is untouched, out of
  scope — see NOTES-roadmap.md).
- KPI cards: total users (split local/Google, plus admin count), total groups,
  total students, key-competency catalog size, distinct tutors
  (`groups.tutor_id`), distinct observers (`group_observers.user_id`).
- Bar chart: groups grouped by study + level.
- Histogram: distribution of centre-wide final scores in bands (0–4/5–6/7–8/
  9–10), computed only over students with a complete final score.
- Small donut charts: users by login method (local/Google) and feedback sends
  outcome (sent/failed) from `feedback_sends`.
- System health panel: groups whose competency weights ≠ 100%, groups with an
  incomplete evaluation (not all students have a final score), students
  without an email, plus a global "groups ready" progress bar (weights = 100%
  and fully evaluated).
- Recent activity feed: latest users created, latest feedback sends (with
  group), latest group snapshots.
- Quick actions: new user, import from ieduca, download backup ZIP, manage
  groups (linking to existing admin screens/endpoints).
- New dependency: `recharts`, used only by the new client chart components.

## Capabilities

### New Capabilities
- `dashboard`: server-aggregated admin overview (KPIs, charts, health panel,
  recent activity, quick actions) rendered on the admin branch of the landing
  page.

### Modified Capabilities
_(none — the landing page's non-admin branch and every other capability are
unaffected; this only adds a new admin-only view.)_

## Impact

- **New module**: `server/modules/dashboard/` — repository (aggregation
  queries: `COUNT`/`GROUP BY` over users, groups, students, competencies,
  feedback_sends, group_snapshots; health checks over weights/grades/email),
  service (composes repository calls in parallel via `Promise.all`, computes
  the final-score histogram), types.
- **New components**: `components/dashboard/*` (client components wrapping
  `recharts` charts: bar, histogram, donuts) plus a KPI card / health-list /
  activity-feed set of tokenized primitives, reused at mobile widths.
- **Changed**: `app/(app)/page.tsx` — admin branch calls the new dashboard
  service behind `requireAdmin` and renders the new components; non-admin
  branch untouched.
- **Dependencies**: adds `recharts` to `package.json`.
- **No schema migration** — all data already exists; this is read-only
  aggregation.
- **Authorization**: every aggregation call sits behind `requireAdmin`
  (`server/modules/auth/auth.guards.ts`); a non-admin session never reaches
  this data or route branch.
- **Out of scope**: the teacher-facing dashboard (their own groups' overview,
  a separate future change), and any historical time-series beyond what
  already exists in the DB (e.g. no new tracking tables).
