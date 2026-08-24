## 1. Migration

- [x] 1.1 Create `server/db/migrations/0016_create_app_settings.sql`:
      `CREATE TABLE app_settings (id uuid PRIMARY KEY DEFAULT
      gen_random_uuid(), idle_timeout_minutes INT NOT NULL DEFAULT 5 CHECK
      (idle_timeout_minutes BETWEEN 1 AND 120));` followed by a single
      seeding `INSERT INTO app_settings DEFAULT VALUES;` in the same
      migration so exactly one row exists from the start. Run the migration
      locally.

## 2. Settings module

- [x] 2.1 Create `server/modules/settings/settings.types.ts`:
      `AppSettings { idleTimeoutMinutes: number }`.
- [x] 2.2 Create `server/modules/settings/settings.schema.ts`:
      `updateSettingsSchema = z.object({ idleTimeoutMinutes:
      z.number().int().min(1, "...").max(120, "...") })`, plain-Catalan
      messages.
- [x] 2.3 Create `server/modules/settings/settings.repository.ts`:
      `getSettings(): Promise<AppSettings>` (`SELECT idle_timeout_minutes
      FROM app_settings LIMIT 1`) and `updateSettings(idleTimeoutMinutes:
      number): Promise<AppSettings>` (`UPDATE app_settings SET
      idle_timeout_minutes = $1`, no `WHERE` needed since there's only ever
      one row, `RETURNING idle_timeout_minutes`).
- [x] 2.4 Create `server/modules/settings/settings.service.ts`:
      `getIdleTimeoutMinutes(): Promise<number>` wrapping `getSettings` with
      a short (~30s) in-memory cache (module-level `{ value, expiresAt }`,
      no new dependency); `updateIdleTimeoutMinutes(input): Promise<AppSettings>`
      validates via `updateSettingsSchema`, calls `updateSettings`, and
      invalidates the cache so the next read reflects the change without
      waiting out the TTL.
- [x] 2.5 Unit-test the schema: accepts 1, 60, 120; rejects 0, 121, and a
      non-integer.
- [x] 2.6 Unit-test the repository against the test DB: `getSettings`
      returns the seeded row's value; `updateSettings` changes it and
      `getSettings` reflects the new value afterward.
- [x] 2.7 Unit-test the service (mocking the repository): `getIdleTimeoutMinutes`
      calls the repository once and serves the cached value on a second
      call within the TTL window (use fake timers); `updateIdleTimeoutMinutes`
      invalidates the cache so the very next `getIdleTimeoutMinutes` call
      re-queries instead of serving a stale cached value.

## 3. Settings API routes

- [x] 3.1 Create `app/api/settings/route.ts`: `GET` requires only an
      authenticated session (`if (!session?.user) unauthorized`, matching
      the layout's existing check — any authenticated user, not just
      admin), returns `{ idleTimeoutMinutes }`. `PATCH` requires
      `requireAdmin(session?.user)`, parses the body with
      `updateSettingsSchema` (`safeParse`, matching the existing route
      convention), calls `updateIdleTimeoutMinutes`, returns the updated
      settings; `errorToResponse` on failure.

## 4. Auth: idle invalidation

- [x] 4.1 Add `lastActivityAt?: number` and `invalid?: boolean` to the `JWT`
      interface in `types/next-auth.d.ts`.
- [x] 4.2 Update `jwt` callback in `next-auth.config.ts`: on `trigger ===
      "update"`, set `token.lastActivityAt = Date.now()` and clear
      `token.invalid`. On every invocation (including passive reads),
      compute the idle window via `settings.service.getIdleTimeoutMinutes()`
      and compare `Date.now() - (token.lastActivityAt ?? token.iat * 1000)`
      against it in milliseconds; if exceeded, set `token.invalid = true`.
      The existing `user`-present branch (fresh sign-in) continues to run
      first and implicitly resets `lastActivityAt`/`invalid` by rebuilding
      the token from scratch.
- [x] 4.3 Update `session` callback: if `token.invalid`, return `{
      ...session, user: undefined } as Session` (documented inline cast);
      otherwise populate `session.user` as today.
- [x] 4.4 Unit-test the callback logic (extract the idle-check into a small
      pure/testable helper if the callbacks themselves are hard to unit
      test directly, e.g. `isSessionIdle(lastActivityAt: number | undefined,
      issuedAt: number, timeoutMinutes: number, now: number): boolean` in
      `server/modules/auth/`): idle beyond timeout → true; within timeout →
      false; falls back to `issuedAt` when `lastActivityAt` is undefined
      (a token issued before this change, or a fresh token that hasn't had
      an update tick yet).

## 5. Client: idle watcher

- [x] 5.1 Create `components/idle-logout-watcher.tsx` (`"use client"`):
      fetches the current `idleTimeoutMinutes` from `GET /api/settings` on
      mount; listens to `mousedown`/`keydown`/`touchstart`/`scroll`,
      throttled so it calls `useSession().update()` (from `next-auth/react`)
      at most once per 60s; maintains a countdown and shows an in-app
      warning banner/dialog (not a browser `alert`) at `timeout - 1min`
      remaining; on reaching zero, calls `signOut({ callbackUrl:
      "/login?reason=idle" })`.
- [x] 5.2 Add `BroadcastChannel` sync: post `{ type: "activity" }` on every
      throttled tick and `{ type: "logout" }` right before `signOut()`;
      listen for both from other tabs — `"activity"` resets this tab's local
      countdown, `"logout"` immediately triggers this tab's own `signOut()`.
- [x] 5.3 Mount `IdleLogoutWatcher` once in the authenticated shell
      (`app/(app)/layout.tsx` or `AppShell`), and confirm `SessionProvider`
      wraps the tree (add one at the root layout if it doesn't already,
      since `useSession`/`update()` require it — `signOut` alone doesn't,
      but this component also needs `useSession`).
- [x] 5.4 Update `app/(auth)/login/` to read a `?reason=idle` query param
      and show "La sessió s'ha tancat per inactivitat." above the login
      form when present.

## 6. Admin UI: idle timeout setting

- [x] 6.1 Add `{ href: "/admin/security", label: "Seguretat", icon: ... }`
      to `ADMIN_NAV_ITEMS` in `components/shell/nav-items.ts`.
- [x] 6.2 Create `app/(app)/admin/security/page.tsx` (server component,
      `redirect` if not admin, matching the other `/admin/*` pages) and a
      `security-form.tsx` client component: a numeric input for
      `idleTimeoutMinutes` (1–120), saved via `PATCH /api/settings` on
      submit, with inline plain-Catalan validation errors.

## 7. Verification

- [x] 7.1 Run `npm run test` and confirm all new and existing tests pass.
      (375 tests, all green; one flaky argon2-hashing timeout in
      `auth.service.test.ts` under full-suite parallel load, confirmed
      unrelated by re-running that file in isolation — passed cleanly.)
- [x] 7.2 Run `tsc --noEmit` and `npm run lint`, confirm both are clean.
- [x] 7.3 Manually run the app: as admin, set a short idle timeout (e.g. 1
      minute), confirm the in-app warning appears before logout and the
      login screen shows the idle message after logout; confirm activity in
      one tab keeps a second idle tab alive, and that signing out in one tab
      signs out the other; confirm a direct API call with a stale-idle
      session cookie is rejected server-side (not just redirected
      client-side); confirm a non-admin cannot change the timeout.
