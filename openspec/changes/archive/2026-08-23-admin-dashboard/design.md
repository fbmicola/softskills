## Context

`app/(app)/page.tsx` currently branches on `session.user.isAdmin` but renders
the same static placeholder text either way. This change fills in the admin
branch only. The data it needs already lives across several existing modules
(`users`, `groups`, `students`, `competencies`, `feedback`, `snapshots`) —
no new tables, no new writes. The work is aggregation + presentation.

## Goals / Non-Goals

**Goals:**
- One server round-trip renders the whole dashboard (no client-side waterfall
  of separate widget fetches).
- All aggregation SQL lives in the new `dashboard` module's repository, never
  in the page or in other modules' repositories (keeps `groups`/`users`/etc.
  repositories free of dashboard-specific queries).
- The final-score histogram reuses the existing `finalScore` calc semantics
  (same "all competencies graded" gating) rather than re-deriving grading
  rules.
- The page stays fast even as data grows: aggregate in SQL (`COUNT`,
  `GROUP BY`), not by loading full row sets into Node and reducing in memory,
  wherever a SQL aggregate is equivalent.

**Non-Goals:**
- The teacher/non-admin dashboard (separate future change, per
  `NOTES-roadmap.md`).
- Real-time/live-updating widgets — this is a server-rendered snapshot as of
  page load; no polling, no websockets.
- Historical trends beyond current DB state (no new time-series tables).
- Configurable/customizable widget layout — the widget set is fixed for v1.

## Decisions

- **New module `server/modules/dashboard/`** (repository + service + types),
  not scattered helper functions in `app/`. Matches the existing
  module/layering convention (`api → service → repository`, SQL only in
  repository) and keeps the page component thin.

- **Final-score histogram computed with dedicated SQL, not `getMatrix`
  per group.** `getMatrix` (in `grades.service`) is designed for one group's
  UI matrix and would require N+1 calls (one per group) plus in-Node
  weighted-average recomputation for every student in the centre. Instead the
  dashboard repository runs one SQL query per group-competency-weight join
  that mirrors `finalScore`'s math (`SUM(grade * weight) / 100` per student,
  gated to students where every assigned competency has a grade — via a
  `COUNT(assigned) = COUNT(graded)` check), then buckets the resulting scores
  into bands (0–4/5–6/7–8/9–10) in SQL with `CASE`/`width_bucket` or by
  fetching just the per-student final values (one row per student, not per
  grade) and bucketing in the service. The bucketing step happens in the
  service (simple, easily unit-tested) over a compact repository result
  (studentId → raw final score), not in raw SQL, to keep the rounding rule
  (`roundHalfUp`, shared from `grades.calc`) as the single source of truth for
  "which band a score falls in" — the repository returns raw scores, the
  service imports `grades.calc` to round and bucket. This is the heaviest
  query in the module; it's still a single aggregate query over grades, not
  per-group iteration.

- **All widgets computed in one service call, fanned out with
  `Promise.all`.** Each repository function is a focused, independently
  testable query (counts, groups-by-study-level, health checks, recent
  activity, histogram). The service composes them in parallel and assembles
  one `DashboardData` object; the page does one `await getDashboard()`.

- **Charts are client components under `components/dashboard/*`,
  data-only props from the server.** The server component fetches and passes
  plain serializable data (numbers/arrays); `recharts` components run
  client-side (`"use client"`) since they need the DOM/canvas. No client-side
  data fetching — charts are pure presentation over server-provided props.

- **New dependency: `recharts`.** Chosen over hand-rolled SVG or a heavier
  charting lib because it's the de-facto React charting library, tree-shakes
  reasonably, and its components compose well with Tailwind/token-driven
  styling (colors passed as props, so the accent/health tokens still drive
  the palette — no hardcoded chart colors).

- **KPI cards, health list, and activity feed reuse existing tokenized
  primitives** (`--surface`, `--border`, `--radius`, spacing scale) and follow
  the mobile card-stacking convention already used by `DataTable`, rather than
  inventing new layout primitives beyond what's needed for a chart wrapper.

- **Health panel and quick actions link into existing screens/endpoints**
  (e.g. a group with weights ≠ 100% links to that group's Capacitats tab) —
  no new remediation UI, this view is diagnostic + navigational only.

## Risks / Trade-offs

- [Risk] The histogram query is the most complex SQL in the module (join
  across students, group_competencies, grades, with a completeness check per
  student) → Mitigation: isolate it in its own repository function with a
  dedicated unit/integration test against the test DB; keep the bucketing
  logic in TypeScript (reusing `grades.calc`) so the SQL only needs to return
  raw per-student final scores.
- [Risk] Aggregating "system health" (weights ≠ 100%, incomplete evaluations,
  students without email) could get expensive if run naively per-group in a
  loop → Mitigation: express each check as a single set-based SQL query
  (e.g. `GROUP BY group_id HAVING SUM(weight) <> 100`) returning only the
  offending groups/students, not scanning per-group in application code.
- [Risk] `recharts` is a new client bundle dependency → Mitigation: it's only
  imported by `components/dashboard/*`, which only render on the admin
  landing page, so it doesn't bloat other routes' bundles (Next.js code-splits
  per route/component).
- [Trade-off] No caching layer (e.g. Redis) for the dashboard despite the
  proposal noting the histogram is "cacheable" — deferred: the query set is a
  handful of indexed aggregates, expected fast enough at current data volumes
  (a single school's data). Revisit only if page load is measurably slow.

## Migration Plan

No schema migration. Deploy steps:
1. Add `recharts` to `package.json`.
2. Add the `server/modules/dashboard/` module (repository, service, types,
   tests).
3. Add `components/dashboard/*` client chart/card components.
4. Replace the admin branch of `app/(app)/page.tsx` to call the service and
   render the new components; leave the non-admin branch untouched.
5. No rollback complexity beyond reverting the page/module — no data written,
   nothing to undo.

## Open Questions

None outstanding — behavior is fully determined by existing grading rules and
the widget list in the proposal.
