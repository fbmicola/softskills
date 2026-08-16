## Why

The app currently has no authentication. Tutors and the admin need distinct,
secure ways to sign in before any group/student data can be built on top of
authorization checks. This change establishes the auth foundation (both login
paths, session shape, and route guards) so every future feature can enforce
role + ownership from day one.

## What Changes

- Add a **Credentials provider** login for a single local **admin** superuser.
  - Password stored only as a strong hash (argon2/bcrypt); never plaintext.
  - Exactly one admin account, seeded from environment variables (no admin
    signup/registration flow).
- Add a **Google provider** login for **tutors**.
  - Restricted to the `insbaixcamp.cat` domain.
  - Domain restriction is **re-validated server-side** in the `signIn`
    callback — the client-asserted domain/claims are never trusted.
  - A matching `tutor` row must already exist for that email; if none exists,
    sign-in is denied (no auto-provisioning of tutors).
- Sessions are **JWT-based** and carry `role` (`admin | tutor`) plus the
  matching entity id (`adminId` or `tutorId`).
  - The server always re-derives authorization from the JWT/session on each
    request; client-supplied role/id values are never used to make access
    decisions.
- Add reusable server-side route guards:
  - `requireAdmin()` — fails closed unless the session role is `admin`.
  - `requireTutorOwning(groupId)` — fails closed unless the session role is
    `tutor` and owns the given group.
    - Groups don't exist yet in this change, so ownership is implemented and
      tested against a stub group-ownership lookup. It becomes fully active
      once the groups change lands, without changing the guard's contract.
- New DB schema: `admin_user` and `tutor` tables, plus the migration runner
  and pool needed to apply them.
- New login UI under `app/(auth)` (Catalan user-facing text, per project
  language rules).

**Out of scope**: no student/group data, no group ownership data model beyond
the stub, no password reset flow, no tutor self-registration.

## Capabilities

### New Capabilities
- `auth`: Authentication (admin credentials login, tutor Google login with
  domain + tutor-row re-validation), JWT session shape (`role`, entity id),
  and reusable server-side authorization guards (`requireAdmin`,
  `requireTutorOwning`).

### Modified Capabilities
_None — no existing specs to modify._

## Impact

- **New**: `server/db/` — `pg` pool (`client.ts`) and migration runner;
  migrations adding `admin_user` and `tutor` tables.
- **New**: `server/modules/auth/` — repository, service, types, schema
  (zod), guards, and tests.
- **New**: `server/shared/` — cross-module utilities needed by auth (e.g.
  hashing helpers, shared error types) as required.
- **New**: `app/api/auth/` — Auth.js route handler wiring the Credentials and
  Google providers, `signIn` callback with domain + tutor-row checks, and JWT
  session callback.
- **New**: `app/(auth)/` — login UI (Catalan strings, no logic/SQL).
- **Env vars**: admin seed credentials (e.g. email/username + password or
  password hash), Google OAuth client id/secret, `NEXTAUTH_SECRET` (or
  equivalent). `.env.example` will be updated accordingly.
- **No impact** on student personal data — none exists yet in this change.
