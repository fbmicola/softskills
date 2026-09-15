## 1. Login rate limiter module

- [x] 1.1 Create `server/modules/auth/client-ip.ts` exporting `getClientIp(headers)` — first `x-forwarded-for` entry (comma-split, trimmed), else `x-real-ip`, else `"unknown"` — and verify with a unit test covering all three branches plus a multi-IP `x-forwarded-for` value
- [x] 1.2 Create `server/modules/auth/login-rate-limit.ts` with a module-level `Map<string, { failures: number; lockedUntil: number | null }>` and three exports: `isLockedOut(ip): boolean`, `recordFailure(ip): void` (increments failures, sets a 15-minute lockout once failures reach 5, clears the entry via `setTimeout` after the window), and `recordSuccess(ip): void` (resets/deletes the entry)
- [x] 1.3 Unit-test `login-rate-limit.ts`: 5 failures lock out the 6th attempt, a success resets the counter, a locked-out IP is rejected until its window elapses (use fake timers), and a different IP is unaffected by another IP's failures

## 2. Wire the limiter into sign-in

- [x] 2.1 In `server/modules/auth/next-auth.config.ts`, in the Credentials provider's `authorize(credentials, req)`, resolve the IP via `getClientIp(req.headers)` and throw an `Error("Has superat el nombre màxim d'intents. Torna-ho a provar d'aquí 15 minuts.")` before calling `verifyLocalCredentials` when `isLockedOut(ip)` is true
- [x] 2.2 After `verifyLocalCredentials` resolves, call `recordFailure(ip)` when it returns falsy and `recordSuccess(ip)` when it returns a user, before the existing `return` statements
- [x] 2.3 Confirm the Google provider's `signIn` callback path is untouched (no IP/lockout check added there) — verify by re-reading the diff against `openspec/specs/auth/spec.md`'s "Google sign-in is not subject to this limit" scenario

## 3. Security headers

- [x] 3.1 Add an async `headers()` function to `next.config.mjs` returning one entry with `source: "/:path*"` and the 5 fixed headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`) with the exact values from `openspec/specs/security-headers/spec.md`
- [x] 3.2 Verify manually with `npm run dev` + `curl -I http://localhost:3000/` (and one `app/api` route) that all 5 headers are present with the exact expected values

## 4. Full verification

- [x] 4.1 Run `npm run test` and confirm all new and existing tests pass
- [x] 4.2 Run `npm run lint` and confirm it passes clean
- [x] 4.3 Manually verify the lockout end-to-end against the running dev server: 5 failed local logins from the same browser return the normal invalid-credentials error, the 6th returns the Catalan lockout message, and a valid login after a reset (new IP or waiting out the window) succeeds
