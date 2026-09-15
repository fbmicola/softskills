## Why

The current build has two known gaps flagged in a security review: the local
login has no defence against credential brute-forcing, and the app sends no
hardening HTTP headers, leaving it more exposed to clickjacking, MIME-sniffing
and referrer leakage than a baseline production app should be. Both are small,
self-contained fixes and should land before the app opens up to more users and
features.

## What Changes

- Local (Credentials-provider) login SHALL lock out an IP after 5 consecutive
  failed attempts within a 15-minute window; the lockout lasts 15 minutes and
  is lifted early by a successful login (counter reset).
- The client IP SHALL be read from `x-forwarded-for` / `x-real-ip`, falling
  back to `"unknown"` when neither header is present.
- Google sign-in is explicitly out of scope for this limiter (Google already
  throttles its own login).
- Attempt counters and lockouts SHALL be tracked in an in-memory `Map` with a
  `setTimeout`-based TTL — no Redis, no new database table, no persistence
  across server restarts.
- A locked-out attempt SHALL surface the Catalan message: "Has superat el
  nombre màxim d'intents. Torna-ho a provar d'aquí 15 minuts."
- The app SHALL send the following response headers on every route:
  `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy: camera=(), microphone=(), geolocation=()`,
  `Strict-Transport-Security: max-age=63072000; includeSubDomains`.
- Content-Security-Policy is explicitly **out of scope** here — App Router
  nonce-based CSP is a bigger, separate change.

## Capabilities

### New Capabilities
- `security-headers`: baseline HTTP hardening headers applied to every
  response, independent of any single feature module.

### Modified Capabilities
- `auth`: adds a requirement that local Credentials sign-in enforces a
  per-IP attempt limit and lockout window; Google sign-in is unaffected.

## Impact

- `server/modules/auth/next-auth.config.ts` — call the limiter from the
  Credentials `authorize()` callback (check before verifying, record
  failure/success after).
- `server/modules/auth/` — new limiter module (in-memory store + Catalan
  lockout error), plus IP-extraction helper.
- `next.config.mjs` — add a `headers()` export applying the fixed header set
  to all routes.
- No database migration. No new dependency. No change to session/idle-logout
  behaviour, Google sign-in, or any other module.
