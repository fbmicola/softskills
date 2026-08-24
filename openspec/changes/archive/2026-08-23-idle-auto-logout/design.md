## Context

Auth.js (`next-auth` v4) is configured with `session: { strategy: "jwt",
maxAge: 60 * 60 * 8 }` and two callbacks: `jwt` (runs whenever a token is
created *or read* — at sign-in, and on every `getServerSession`/`useSession`/
`/api/auth/session` call) and `session` (shapes what the client/server sees).
`app/(app)/layout.tsx` already does `if (!session?.user) redirect("/login")`,
and every server-side guard (`requireAdmin`, `requireGroupWrite`,
`requireGroupRead`) already throws `UnauthorizedError` when its `session`
argument is falsy or lacks `userId`. This existing fail-closed shape is
exactly the enforcement point idle-timeout invalidation needs — no guard
changes required, only making the `session` callback omit `user` when the
token is stale. `user-preferences` already establishes the singleton-ish
repository/service/schema/types module shape this change's new `settings`
module (a true singleton row, not per-user) follows.

## Goals / Non-Goals

**Goals:**
- An admin-configurable idle timeout (1–120 min, default 5) stored in a new
  singleton `app_settings` table, readable by any authenticated session,
  editable only by an admin.
- Server-side enforcement, not just a client-side redirect: a session whose
  last recorded activity is older than the timeout is invalidated at the
  `jwt`/`session` callback level, so a direct API call with a stale cookie
  is rejected the same way a missing session already is today.
- A client-side watcher that listens to real user interaction (throttled),
  warns ~1 minute before expiry, and calls `signOut()` on expiry — kept in
  sync across tabs via `BroadcastChannel`.
- The existing 8-hour `maxAge` ceiling is untouched — idle timeout is an
  *additional*, shorter-lived invalidation on top of it, never a
  replacement.

**Non-Goals:**
- No per-role or per-user idle timeout — one global value.
- No other global settings beyond the timeout in this change (the table is
  shaped to hold more later, but nothing else is added now).
- No new dedicated "activity ping" REST endpoint — see the update-trigger
  decision below.

## Decisions

- **`app_settings` is a true singleton, enforced at the DB level.** One row,
  seeded by the migration itself (`INSERT ... VALUES (...)` in the same
  migration, not left for the application to create on first read — unlike
  `user_preferences`'s get-or-create pattern, there is no natural "owner"
  moment to lazily create a global settings row, so the migration guarantees
  exactly one row exists from the start). A migration-level `CHECK` (a
  single-row uniqueness trick isn't needed since the app never inserts a
  second row — `settings.repository.ts` only ever does `SELECT`/`UPDATE`,
  never `INSERT`) plus `idle_timeout_minutes INT NOT NULL DEFAULT 5 CHECK
  (idle_timeout_minutes BETWEEN 1 AND 120)`.
- **The client's "activity ping" is `useSession().update()`, not a custom
  endpoint.** NextAuth v4's built-in session-update mechanism
  (`next-auth/react`'s `update()`, which POSTs to the already-existing
  `/api/auth/session` route from the catch-all `[...nextauth]` handler)
  invokes the `jwt` callback with `trigger === "update"`. The idle watcher
  calls `update()` (throttled to at most once per 60s) on real user
  interaction; the `jwt` callback sets `token.lastActivityAt = Date.now()`
  only when `trigger === "update"` — a passive read (e.g. a server
  component calling `getServerSession`) never bumps the timestamp, so
  background/server-driven reads can't masquerade as user activity. This
  avoids a new endpoint and new route-level auth wiring entirely.
- **Invalidation happens on every `jwt` callback invocation, not just
  updates**: on every call, compare `Date.now() - (token.lastActivityAt ??
  token.iat * 1000)` against the timeout (fetched via
  `settings.service.getIdleTimeoutMinutes()`, in-memory-cached with a short
  TTL — see below). If stale, the callback sets a `token.invalid = true`
  marker (clearing `userId`/`isAdmin` is not enough by itself, since old
  already-issued tokens mid-flight could still carry them — an explicit
  marker is unambiguous) and returns the token as-is otherwise. New logins
  overwrite the whole token via the `user` branch already present, which
  implicitly clears any stale marker.
- **The `session` callback becomes the actual enforcement point**: if
  `token.invalid`, it returns `{ ...session, user: undefined } as Session` —
  omitting `user` entirely (a deliberate, isolated `as Session` cast, since
  the augmented `Session` type requires `user`). This makes
  `session?.user` falsy exactly like today's "no session" case, so
  `app/(app)/layout.tsx`'s existing redirect and every guard's existing
  `if (!session) throw new UnauthorizedError()` fail closed without any
  changes to that code.
- **Short in-memory cache for the timeout value** (`settings.service.ts`,
  e.g. a module-level `{ value, expiresAt }` with a ~30s TTL): the `jwt`
  callback runs on essentially every request that touches the session, so
  querying `app_settings` unconditionally on each one would add a DB
  round-trip to every page load. A 30s-stale timeout value is an acceptable
  trade-off for a setting an admin changes rarely and that isn't
  security-load-bearing at second-level precision (the 8h `maxAge` is the
  hard ceiling regardless).
- **`lastActivityAt` (and the `invalid` marker) live only in the JWT**, not
  in `app_settings` or any DB table — this is per-session state, unrelated
  to the global timeout value itself.
- **Client watcher** (`components/idle-logout-watcher.tsx`, mounted once in
  the authenticated shell): listens to a small set of real interaction
  events (`mousedown`, `keydown`, `touchstart`, `scroll`), throttled so the
  `update()` call fires at most once per 60s regardless of event frequency;
  maintains a local countdown from the fetched timeout; shows an in-app
  warning (not a browser `alert`) at `timeout - 1min`; on reaching zero,
  calls `signOut({ callbackUrl: "/login?reason=idle" })`. `/login` reads
  `?reason=idle` to show "sessió tancada per inactivitat" — a query param,
  not a stored flag, so it's inherently per-navigation and self-clearing.
- **Cross-tab sync via `BroadcastChannel`**: the watcher posts `{ type:
  "activity" }` on every throttled activity tick and `{ type: "logout" }`
  right before calling `signOut()`; every tab's watcher resets its own
  countdown on `"activity"` and immediately calls `signOut()` on `"logout"`
  — so one tab going idle-triggered doesn't leave sibling tabs silently
  still "logged in" client-side until their own timers separately expire.
  `BroadcastChannel` is used directly (no library) — it's a standard browser
  API with no polyfill needed for this app's supported browsers.

## Risks / Trade-offs

- **[Risk]** The 30s cache means a just-lowered timeout takes up to 30s to
  take effect for in-flight sessions. → **Mitigation**: acceptable — this is
  an admin-tuned global setting, not a per-request security boundary; the
  8h `maxAge` ceiling bounds worst-case exposure regardless.
- **[Risk]** `useSession().update()` triggering the `jwt` callback on a
  throttled timer still means one network round-trip per activity tick. →
  **Mitigation**: throttled to once/60s and only on real interaction (never
  on a timer alone), matching the proposal's explicit "lligat a interacció
  real, no a peticions de fons" requirement.
- **[Risk]** A user who leaves a tab genuinely idle but has another tab
  actively used relies on `BroadcastChannel` to stay logged in across both.
  → **Mitigation**: this is intentional — activity in any tab is activity
  for the session as a whole, and the broadcast keeps every tab's countdown
  synced so none of them independently times out early.
- **[Trade-off]** Returning `{ ...session, user: undefined } as Session`
  requires one type-unsafe cast. → **Mitigation**: isolated to a single line
  in the `session` callback, documented inline; the alternative (loosening
  the augmented `Session.user` type to `| undefined` everywhere) would
  weaken type safety across every other server-side consumer that
  currently relies on `session.user` being present once truthy.

## Migration Plan

`server/db/migrations/0016_create_app_settings.sql` creates the table and
seeds its single row in the same migration. Additive otherwise: new
`settings` module, new JWT/session callback logic (gated by a new optional
`lastActivityAt`/`invalid` field on the JWT type, so a token issued before
this change simply has `lastActivityAt` undefined and falls back to `iat`),
new client watcher, new admin UI section. Nothing to roll back beyond
reverting the change and the migration (dropping `app_settings`).

## Open Questions

None outstanding — the singleton-row seeding, the update-trigger-as-activity-
ping mechanism, the `session`-callback invalidation shape, and the caching
strategy are settled above.
