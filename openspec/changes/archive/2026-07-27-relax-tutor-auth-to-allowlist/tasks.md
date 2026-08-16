## 1. Service layer

- [x] 1.1 In `server/modules/auth/auth.service.ts`, simplify
      `authorizeTutorSignIn` to authorize solely on `findTutorByEmail`
      (drop the `hostedDomain` parameter/check)
- [x] 1.2 Remove `hasAllowedTutorDomain` and `devAllowedEmails` (and the
      now-unused `ALLOWED_TUTOR_DOMAIN` constant if nothing else uses it)

## 2. Auth.js wiring

- [x] 2.1 In `server/modules/auth/next-auth.config.ts`, remove the `hd`
      authorization param and its `AUTH_DEV_ALLOWED_EMAILS`-based
      conditional from the Google provider config
- [x] 2.2 Update the `signIn` callback call site to match the simplified
      `authorizeTutorSignIn` signature (no `hostedDomain` argument)

## 3. Configuration cleanup

- [x] 3.1 Remove `AUTH_DEV_ALLOWED_EMAILS` from `.env` and `.env.example`
      (`.env` was already clean; `.env.example` updated)

## 4. Tests

- [x] 4.1 Update `server/modules/auth/auth.service.test.ts`:
      remove the domain-mismatch and dev-allowlist test cases
- [x] 4.2 Add/keep coverage for: matching tutor row authorizes regardless of
      email domain; no matching tutor row denies regardless of domain

## 5. Verification

- [x] 5.1 Run `npm run lint`, `npx tsc --noEmit`, and `npm run test`;
      confirm all pass — 30/30 tests pass, lint and type-check clean
- [x] 5.2 Manually verify tutor Google sign-in with a non-`insbaixcamp.cat`
      test account that has a matching `tutor` row now succeeds —
      confirmed working by user with fborrell@gmail.com
