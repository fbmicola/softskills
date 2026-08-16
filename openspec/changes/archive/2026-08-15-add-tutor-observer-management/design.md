## Context

Observer management for a group currently lives only in `/admin/groups`
(`groups-admin.tsx`), gated by `requireAdmin` on both the list/add endpoint
(`GET/POST /api/groups/[id]/observers`) and the remove endpoint
(`DELETE /api/groups/[id]/observers/[userId]`). The candidate picker in that
UI is fed by `GET /api/users`, which is itself `requireAdmin`-only and returns
every user's full record (email, `isAdmin`, etc.) — appropriate for an admin
screen, not for handing to a tutor.

The group page (`app/(app)/groups/[id]`) already has a header area (with the
"Guardar avaluació actual" action) and a tabbed body (Alumnes, Capacitats,
Avaluació, Feedback) built on shared tokenized primitives (`EditDialog`,
`DataTable`, `Tabs`). Observer management needs to become reachable from
there for tutors, who have `requireGroupWrite` access to their own group but
no admin access.

## Goals / Non-Goals

**Goals:**
- A tutor can list, add, and remove their own group's observers from the
  group page, with the same server-side authorization already used for
  everything else they can write (`requireGroupWrite`).
- The observer list UI stays compact regardless of team size (internal
  scroll, dense rows), on both the group page and `/admin/groups`.
- The candidate picker (who can be added as an observer) does not leak the
  full user directory (emails, `isAdmin`, other PII) to a tutor.
- Admin's existing `/admin/groups` observer flow keeps working, sharing code
  with the new group-page flow instead of diverging.

**Non-Goals:**
- Changing who can be a tutor, or the group create/edit/delete flow — that
  stays admin-only.
- Changing the "tutor cannot also be an observer of the same group" rule —
  unchanged, still enforced server-side.
- A dedicated "Observadors" tab on the group dashboard — this is a group
  setting, not evaluation data, so it doesn't warrant tab real estate next to
  Alumnes/Capacitats/Avaluació/Feedback.

## Decisions

### 1. Authorization: `requireGroupWrite` on both observer endpoints

`GET/POST /api/groups/[id]/observers` and
`DELETE /api/groups/[id]/observers/[userId]` swap `requireAdmin` for
`requireGroupWrite(session, groupId)`. This is the same guard already used
for students, competencies, and grades on a group, so it's the established
pattern for "admin or this group's tutor." Group observers remain excluded
because `requireGroupWrite` only accepts admins and the group's tutor.

Alternative considered: a new `requireGroupWriteOrAdmin`-style guard — 
rejected, `requireGroupWrite` already does exactly this (see
`auth.guards.ts`).

### 2. New narrow candidates endpoint instead of reusing `GET /api/users`

Add `GET /api/groups/[id]/observer-candidates`, gated by `requireGroupWrite`,
returning only `{ id, name }` for users who are neither the group's tutor nor
already an observer of that group. The service computes this from
`listUsers()` server-side (no new repository query needed beyond what
`listObservers`/group lookup already provide) but strips every field down to
what a picker needs before it leaves the server.

`GET /api/users` stays `requireAdmin`-only and unchanged — it's the admin
user-management screen's data source and returns full user records
(email, `isAdmin`), which a tutor must not receive.

Alternative considered: loosen `GET /api/users` to `requireGroupWrite` and
filter/trim client-side — rejected, that would still transmit full user
records (email, admin flag) to a tutor's browser even if the UI hides them;
filtering must happen server-side to actually protect the data.

### 3. One shared `ObserverManager` component, mounted in two places

Extract the observer list + add/remove UI from `groups-admin.tsx` into a
shared component (e.g. `components/observer-manager.tsx`) that takes
`groupId`, `tutorId`, and `canWrite`, and internally fetches observers from
`GET /api/groups/[id]/observers` and candidates from the new
`observer-candidates` endpoint. It renders as a compact, internally
scrollable list (`max-h-*` + `overflow-y-auto` on the list, not the dialog)
so it doesn't grow the surrounding dialog/section with team size.

- `groups-admin.tsx`'s edit dialog mounts it instead of its inline
  observer block, dropping its dependency on the `users` prop for that part.
- The group page mounts it inside a dialog opened by a new header action
  **"Gestiona observadors"**, next to "Guardar avaluació actual" — consistent
  with the proposal's "header action opening a dialog" placement and with how
  the page already treats group-level (not tab-scoped) actions. Only shown
  when `canWrite` is true (mirrors the snapshot button's guard).

Alternative considered: a dedicated dashboard tab — rejected per Non-Goals
(observer management isn't evaluation content, and adding a tab for it would
outweigh its actual usage frequency).

### 4. `group-dashboard` capability gets the header action only

The `group-dashboard` capability's structure requirement is updated to note
the "Gestiona observadors" header action (visible when `canWrite`), not a new
tab — keeping the tab list (Alumnes, Capacitats, Avaluació, Feedback)
unchanged.

## Risks / Trade-offs

- [Risk] Extracting `ObserverManager` touches working admin UI code →
  Mitigation: keep the extraction mechanical (same fetch calls, same
  error/Catalan copy), no behavior change for admins; existing manual/E2E
  coverage of `/admin/groups` still applies.
- [Risk] A tutor could probe `observer-candidates` to enumerate all users in
  the system (names only) → Mitigation: this is an accepted, minimal
  disclosure (name only, no email/PII) already implied by letting a tutor
  pick from the same user pool an admin picks from; it's strictly less than
  what `GET /api/users` would expose.
- [Risk] Divergence between the two mount points' compact-list styling →
  Mitigation: exactly one component, styled once, both call sites just pass
  props.

## Migration Plan

No database migration. Ship as one change: guard swap, new endpoint,
component extraction, and the two call sites, all deployed together (no
feature flag needed — behavior only adds capability for tutors, doesn't
remove anything from admins).
