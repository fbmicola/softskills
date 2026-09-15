## Context

Auth is Auth.js v4 (`next-auth@^4.24`) with `CredentialsProvider` +
`GoogleProvider`, configured in
`server/modules/auth/next-auth.config.ts` (see `openspec/specs/auth/spec.md`
for current behaviour). The Credentials provider's `authorize(credentials,
req)` receives `req.headers` (next-auth v4 passes a
`Pick<RequestInternal, "body" | "query" | "headers" | "method">`), so the
limiter can read `x-forwarded-for` / `x-real-ip` without any extra plumbing
or Next.js middleware. Security headers are a separate, unrelated concern
(`next.config.mjs`, currently an empty config — see
`openspec/specs/security-headers/spec.md`). See `proposal.md` for the "why".

## Goals / Non-Goals

**Goals:**
- Stop credential-stuffing / brute-force against local accounts with a
  minimal, dependency-free mechanism appropriate for a single-instance app.
- Add the fixed header set to every response with a one-time, static config
  change.

**Non-Goals:**
- Surviving a server restart or working across multiple app instances/
  processes (out of scope; see Risks).
- Any CSP work — deferred to a future change per the proposal.
- Rate-limiting anything other than the Credentials sign-in path (no
  general API rate limiting).

## Decisions

- **In-memory `Map<ip, AttemptState>` with `setTimeout` TTL**, not Redis or
  a DB table. The proposal fixes this choice; rationale: the app already
  runs as a single Node process (`pg` pool is process-local too, per
  `server/db/client.ts`), and losing lockout state on a restart is an
  acceptable trade-off for a low-traffic institute app. Each entry stores
  `{ failures: number, lockedUntil: number | null }`; a `setTimeout` clears
  the entry after the 15-minute window so the map never grows unbounded
  under normal traffic.
- **Limiter lives in `server/modules/auth/`** (e.g.
  `login-rate-limit.ts`), as a small pure-ish module: an `exceeded(ip)`
  check, a `recordFailure(ip)`, and a `recordSuccess(ip)` reset, all
  operating on a module-level `Map`. This keeps the module boundary (auth
  owns its own login-protection logic) and matches the existing pattern of
  small single-purpose files with focused unit tests (e.g. `auth.idle.ts` /
  `auth.idle.test.ts`).
- **Hooked directly into `authorize()`**, not Next.js middleware. The
  Credentials `authorize()` callback is the single choke point for local
  sign-in and already receives `req.headers`; adding middleware would be a
  second mechanism to keep in sync for no benefit here. Order inside
  `authorize()`: extract IP → check `exceeded(ip)` (return `null`/throw
  before touching `verifyLocalCredentials`) → on failed verification call
  `recordFailure(ip)` → on success call `recordSuccess(ip)`.
- **Lockout signalled via a thrown `Error` with the Catalan message**, not a
  plain `return null`. `next-auth`'s Credentials provider surfaces a thrown
  error's message on the client via the `error` query param /
  `signIn()` result, whereas `return null` only yields a generic
  "CredentialsSignin" error — throwing is the only way to get the specific
  lockout copy to the user.
- **IP extraction**: first entry of `x-forwarded-for` (comma-split, trimmed)
  if present, else `x-real-ip`, else the literal string `"unknown"` — a
  small shared helper (`getClientIp(headers)`) so both the limiter check and
  any future caller resolve IP the same way.
- **Headers via `next.config.mjs`'s `headers()` async function**, returning
  the fixed 5-header set for `source: "/:path*"`. Plain static config,
  matches how Next.js documents global security headers; no per-route
  opt-in needed since the requirement is "every response".

## Risks / Trade-offs

- [Risk] In-memory state resets on every deploy/restart, and doesn't share
  state across multiple instances if the app is ever scaled horizontally →
  Mitigation: acceptable now (single instance, low traffic); documented
  here so a future move to multi-instance hosting knows to revisit this
  (e.g. swap the `Map` for a shared store) rather than assuming the
  protection still works.
- [Risk] `x-forwarded-for` is client-influenceable if the app is ever
  exposed directly (not behind a trusted reverse proxy), letting an
  attacker spoof a fresh IP per request and bypass the lockout →
  Mitigation: out of scope to fix here (would require pinning to a
  specific trusted-proxy header contract); acceptable for the current
  deployment model, called out for whoever configures the production
  reverse proxy.
- [Risk] `Strict-Transport-Security` instructs browsers to only use HTTPS
  for this origin for 2 years — if local dev is ever accessed over plain
  HTTP from a browser that already cached the header from a prior HTTPS
  visit to the same host/port, it could fail to load → Mitigation: this is
  standard HSTS behavior and only matters if dev and prod ever share a
  hostname; not the case here (`localhost` in dev vs. the real domain in
  prod).

## Migration Plan

No data migration. Deploy is a plain code change:
1. Add the limiter module + wire it into `authorize()`.
2. Add `headers()` to `next.config.mjs`.
3. Ship in the normal release; no feature flag needed since both changes
   are strictly additive restrictions with no user-facing opt-in.
Rollback: revert the commit; no state to clean up (in-memory only, no
schema change).
