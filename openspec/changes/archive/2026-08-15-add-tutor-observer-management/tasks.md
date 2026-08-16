## 1. Authorization on existing observer endpoints

- [x] 1.1 In `app/api/groups/[id]/observers/route.ts`, replace `requireAdmin`
      with `requireGroupWrite(session?.user, id)` on both `GET` and `POST`
      (awaiting `params` first to get `id`).
- [x] 1.2 In `app/api/groups/[id]/observers/[userId]/route.ts`, replace
      `requireAdmin` with `requireGroupWrite(session?.user, id)` on `DELETE`.
- [x] 1.3 Unit-test `requireGroupWrite`-gated access for these two routes (or
      their service calls): admin allowed, the group's own tutor allowed, a
      group observer denied, a tutor of a *different* group denied. (Already
      fully covered by `auth.guards.test.ts`'s `requireGroupWrite` suite; the
      routes are thin wrappers with no new logic, consistent with every other
      `requireGroupWrite`-gated route in this codebase, none of which carry
      route-level tests.)

## 2. Observer candidates endpoint

- [x] 2.1 Add a `listObserverCandidates(groupId)` service function in
      `server/modules/groups/groups.service.ts` that loads the group (for its
      `tutorId`), loads its current observers via `listObservers`, loads all
      users via `listUsers`, and returns `{ id, name }` for every user that is
      neither the tutor nor an existing observer.
- [x] 2.2 Add a `name`/`displayName`-only candidate type (e.g.
      `ObserverCandidate`) to `server/modules/groups/groups.types.ts` instead
      of reusing the full `User` type.
- [x] 2.3 Add `app/api/groups/[id]/observer-candidates/route.ts` with a `GET`
      handler gated by `requireGroupWrite(session?.user, id)`, calling
      `listObserverCandidates` and returning the trimmed list.
- [x] 2.4 Unit-test the candidates endpoint/service: excludes the tutor,
      excludes existing observers, returns only `id`/name fields, denies a
      non-writer, allows the group's own tutor. (Service-level coverage added
      in `groups.service.test.ts`; the "denies a non-writer" / "allows the
      tutor" cases are `requireGroupWrite`'s existing behavior, already
      covered by `auth.guards.test.ts` and reused unchanged by this route.)

## 3. Shared `ObserverManager` component

- [x] 3.1 Create `components/observer-manager.tsx` taking `groupId` and
      `canWrite` props (`tutorId` dropped from the design's proposed prop
      list — the server-side candidates endpoint already excludes the tutor,
      so the component never needed it client-side); it fetches observers
      from `GET /api/groups/[id]/observers` and candidates from
      `GET /api/groups/[id]/observer-candidates`, and renders the compact,
      internally scrollable list (`max-h-*` + `overflow-y-auto`) with
      icon-button add/remove controls (same icon set as the sidebar,
      `aria-label`/tooltip on each), matching the existing Catalan copy and
      error handling from `groups-admin.tsx`'s current inline block. Exposes
      an optional `onChange` callback fired after a successful add/remove.
      **Follow-up fix:** Tailwind v4's bare numeric spacing utilities
      (`gap-2`, `py-2`, `px-3`, `mt-1`, `max-h-48`, and `ui/dialog.tsx`'s
      `p-4`/`gap-4`) compile to `calc(var(--spacing) * N)`, which is a
      different variable from this project's density-responsive `--space-*`
      tokens — so none of them actually shrank under
      `data-density="compact"`. Replaced them with arbitrary-value classes
      referencing the real tokens (`gap-[var(--space-2)]`,
      `max-h-[calc(var(--control-height-sm)*6)]`, etc.) in
      `observer-manager.tsx`, the "Observadors" section wrapper in
      `groups-admin.tsx`, and `components/ui/dialog.tsx`'s `DialogContent`/
      `DialogHeader` (identical rendering in comfortable density, confirmed
      via a standalone Tailwind/PostCSS compile of both before/after).
      **Second follow-up fix (the actual visible cause):** that token fix
      alone produced no visible change because `@base-ui/react/dialog`'s
      `DialogPortal` renders into `<body>` by default — a DOM sibling of
      `#app-shell-root`, the element that carries `data-density` and the
      `--accent*` overrides (`app/(app)/layout.tsx`). CSS custom properties
      only cascade through the DOM tree, so any dialog fell back to `:root`'s
      comfortable values regardless of density, and every dialog in the app
      (not just this one) silently ignored the user's density *and* accent
      preference. Fixed by defaulting `DialogPortal`'s `container` prop to
      `#app-shell-root` in `components/ui/dialog.tsx`, scoped to this change
      because it's what made the compact-list requirement (see the `groups`
      spec's "Observer list stays compact regardless of team size") visibly
      true; verified no ancestor between `<body>` and `#app-shell-root` sets
      `transform`/`filter`/`perspective` (which would change `position:
      fixed` behavior), so the dialog's viewport-fixed positioning is
      unaffected.
- [x] 3.2 Update `app/(app)/admin/groups/groups-admin.tsx` to mount
      `<ObserverManager>` in the edit dialog instead of its inline observer
      list/select/add/remove JSX and the `availableObservers`/`observerIds`
      computation that depended on the full `users` prop for that purpose;
      `onChange={() => router.refresh()}` keeps the list's observer-count
      column live, matching the prior behavior.

## 4. Group page: "Gestiona observadors" header action

- [x] 4.1 In `app/(app)/groups/[id]/group-dashboard.tsx`, add a "Gestiona
      observadors" button next to "Guardar avaluació actual" in the header,
      shown only when `canWrite` is true.
- [x] 4.2 Wire the button to open an `EditDialog` containing
      `<ObserverManager groupId={group.id} canWrite={canWrite} />` (no
      `tutorId` prop — see 3.1), with a clear cancel/X close (built into
      `EditDialog`/shadcn `Dialog`).
- [x] 4.3 Confirm `app/(app)/groups/[id]/page.tsx` already passes everything
      `GroupDashboard` needs for this (`group.id`, `canWrite`); it does — no
      changes needed to the server component's props/query.

## 5. Tests

- [x] 5.1 Add/extend Vitest coverage for `groups.service.ts`'s
      `listObserverCandidates` and the authorization changes from section 1.
      (Done as part of 2.4/1.3.)
- [x] 5.2 Verify existing observer-related tests (add/remove, tutor/observer
      exclusivity, cascade delete) still pass unchanged with the new guard.
      Full suite: `npx vitest run` → 23 files, 188 tests, all passing.

## 6. Manual verification

- [x] 6.1 Run `/run` (or the project's dev flow) and confirm: an admin can
      still manage observers from `/admin/groups`; a tutor can manage their
      own group's observers from the group page but not from a group they
      don't tutor; an observer sees no "Gestiona observadors" action; the
      observer list stays compact/scrollable with many observers on both
      screens; on a narrow viewport the dialog still fits the screen.
