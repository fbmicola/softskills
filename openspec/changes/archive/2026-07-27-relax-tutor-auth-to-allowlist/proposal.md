## Why

The `insbaixcamp.cat` domain restriction on tutor Google sign-in is redundant
with the existing `tutor` row check — a tutor can only ever sign in if their
email matches a row already curated in the database, so the domain claim adds
no real security and only blocks legitimate cases (e.g. a tutor without a
Workspace account, or testing with a personal Gmail). Moving to a pure
DB allow-list, enforced in production (not just for local testing), removes
that friction while keeping the same fail-closed guarantee: only emails
explicitly registered as tutors can ever get a session.

## What Changes

- **BREAKING**: Change tutor Google authentication from
  "`insbaixcamp.cat` domain + tutor row" to "tutor row only". The `signIn`
  callback authorizes a Google sign-in **if and only if** the authenticated
  email matches an existing `tutor` row — no domain or `hd` claim check.
- Remove the `hd: "insbaixcamp.cat"` parameter from the Google provider's
  authorization request (stop hinting/restricting Google's account chooser
  to that domain).
- Remove the `AUTH_DEV_ALLOWED_EMAILS` dev-only bypass and its associated
  `hd`-omission conditional in the NextAuth config — no longer needed, since
  any Google account with a matching `tutor` row now works cleanly in every
  environment, not just development.
- Update the `auth` spec: the requirement "Tutor login with Google restricted
  to insbaixcamp.cat" becomes "Tutor login with Google by DB allow-list".
  The scenario "Google account outside the allowed domain" is removed (no
  longer a denial reason); the only denial reason left is "no matching tutor
  row".

## Capabilities

### New Capabilities
_None._

### Modified Capabilities
- `auth`: the tutor Google-login requirement changes from domain-restricted
  to DB-allow-list-only, as described above. No other `auth` requirements
  change (admin credentials login, session shape, and the `requireAdmin`/
  `requireTutorOwning` guards are unaffected).

## Impact

- **Modified**: `server/modules/auth/auth.service.ts` — `authorizeTutorSignIn`
  drops the `hostedDomain`/domain-suffix checks and the dev-allowlist
  escape hatch; it authorizes based solely on `findTutorByEmail`.
- **Modified**: `server/modules/auth/next-auth.config.ts` — remove the `hd`
  authorization param and the `AUTH_DEV_ALLOWED_EMAILS`-based conditional
  around it.
- **Modified**: `.env` / `.env.example` — remove `AUTH_DEV_ALLOWED_EMAILS`.
- **Modified**: `server/modules/auth/auth.service.test.ts` — update/replace
  the domain-restriction test cases with allow-list-only cases (any domain +
  matching tutor row succeeds; any domain without a matching row is denied).
- **No schema change** — the `tutor` table and its lookup are unchanged.
- **No impact** on the admin credentials login, session shape, or the
  `requireAdmin`/`requireTutorOwning` guards.
