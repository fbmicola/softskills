## Why

A group's tutor is the person who actually runs day-to-day evaluation, but
today only an admin can manage that group's observers (via `/admin/groups`),
forcing tutors to ask an admin for something that's part of their own group's
setup. The existing observer picker UI is also a plain scrolling list that
grows without bound as the teaching team gets larger.

## What Changes

- The observer endpoints (`GET/POST /api/groups/[id]/observers`,
  `DELETE /api/groups/[id]/observers/[userId]`) move from `requireAdmin` to
  `requireGroupWrite`, so an admin **or** the group's tutor can list, add, and
  remove observers. Group observers (read-only) still cannot manage
  observers — `requireGroupWrite` already excludes them.
- The existing "tutor cannot also be an observer of the same group" rule is
  unchanged and keeps being enforced server-side regardless of who's calling.
- Observer management becomes reachable from the group's own page
  (`app/(app)/groups/[id]`), not just the admin panel, so a tutor can manage
  it without going through `/admin/groups`. Exact placement (header action
  opening a dialog vs. a dedicated section) is a design decision.
- The observer list UI becomes compact with its own internal scroll (dense
  rows/chips) instead of growing the dialog/section with the team size.
- The `/admin/groups` observer UI either keeps working as-is (the endpoint
  now also accepts tutors, so nothing breaks) or is consolidated onto the
  same shared piece used on the group page — a design decision.
- Candidate picker: still any user who is neither the group's current tutor
  nor already an observer of that group.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `groups`: the "Admin adds and removes a group's observers" requirement
  becomes "A group writer (admin or tutor) adds and removes a group's
  observers", covering the new authorization (`requireGroupWrite`), where the
  management UI lives (the group page), and the compact/scrollable list
  requirement.
- `group-dashboard`: minor addition if observer management is surfaced from
  the group page's header/tabs, so the dashboard's structure requirement
  stays accurate.

## Impact

- `server/modules/auth/auth.guards.ts` — no change (reuses existing
  `requireGroupWrite`).
- `app/api/groups/[id]/observers/route.ts`,
  `app/api/groups/[id]/observers/[userId]/route.ts` — swap `requireAdmin` for
  `requireGroupWrite`.
- The observer candidate picker needs a user list scoped to what a tutor may
  see; today's `GET /api/users` is admin-only and lists every user in the
  system. Whether to reuse it (only for admins/tutors already implicitly
  trusted with a group) or add a narrower, `requireGroupWrite`-gated
  candidates endpoint is a design decision.
- `app/(app)/groups/[id]/group-dashboard.tsx`, `app/(app)/groups/[id]/page.tsx`
  — surface observer management; `app/(app)/admin/groups/groups-admin.tsx` —
  adjust or consolidate its existing observer UI.
- No new dependencies, no database migration.

## Out of Scope

Everything else about groups (create/edit/delete stays admin-only) and the
rest of the roadmap.
