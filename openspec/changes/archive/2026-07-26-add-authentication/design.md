## Context

The project has no auth yet. This change lays the foundation two future
changes depend on: the admin dashboard and the tutor/group experience. It must
land the DB layer (`server/db`), the `auth` module, the Auth.js route wiring,
and the login UI, all following the project's fixed layering
(`app/api -> service -> repository`, SQL only in repositories) and its two
fixed auth mechanisms (Credentials for admin, Google for tutors) — see
`openspec/project.md`.

Groups don't exist yet, so `requireTutorOwning(groupId)` has nothing real to
check ownership against. This design has to make that guard fully testable
now and safe to wire to real data later without changing its call signature.

## Goals / Non-Goals

**Goals:**
- Single admin superuser, local Credentials login, seeded from env vars,
  password stored as an argon2/bcrypt hash.
- Tutor login via Google, hard-restricted to `insbaixcamp.cat`, re-validated
  server-side, denied unless a matching `tutor` row exists.
- JWT session carrying `role` and the owning entity id, with the server always
  re-deriving authorization rather than trusting session/client claims blindly
  for anything beyond identity.
- Two reusable, fail-closed server-side guards: `requireAdmin()` and
  `requireTutorOwning(groupId)`.
- DB foundation: pool + migration runner + `admin_user` and `tutor` tables.
- Login UI (Catalan) under `app/(auth)`.

**Non-Goals:**
- Group data model or real ownership lookups (stubbed only).
- Tutor self-registration or password reset flows.
- Student/group/competency data or endpoints.
- Multi-admin support.

## Decisions

### 1. Auth.js configuration: two providers, one callback surface
Use Auth.js (NextAuth) with `CredentialsProvider` (admin) and `GoogleProvider`
(tutor) registered in the same `app/api/auth/[...nextauth]` route. Alternative
considered: separate auth stacks per role — rejected, it would duplicate
session/JWT handling and route wiring for no isolation benefit; role
separation is already enforced by provider + callback logic, not by having
separate stacks.

### 2. Admin credentials: seed from env, verify in repository/service
On startup (or lazily on first login attempt), the admin identity is sourced
from env vars (e.g. `ADMIN_EMAIL`, `ADMIN_PASSWORD_HASH`). The `authorize()`
callback delegates to `auth.service` which compares the submitted password
against the stored hash with argon2/bcrypt `verify`. Alternative considered:
store the admin row via a one-off migration/seed script with a plaintext env
password hashed at seed time — kept as an option, but the simpler path for v1
is comparing directly against an env-provided hash (`ADMIN_PASSWORD_HASH`) so
there's no plaintext secret at rest or in process memory beyond the request
handling the login. Either way, exactly one `admin_user` row exists.

### 3. Tutor domain + row check in `signIn` callback
The Google profile's `hd` (hosted domain) claim and email suffix are both
checked server-side in the `signIn` callback — never trusting a client-passed
domain. After the domain check passes, `auth.service` queries the `tutor`
table by email; if no row exists, `signIn` returns `false` (denied). This
keeps "is this a real tutor" as a server-side, DB-backed decision, not an
artifact of who Google lets through OAuth.

### 4. Session/JWT shape
The `jwt` callback stamps `role` (`admin | tutor`) and the entity id
(`adminId` or `tutorId`) onto the token at sign-in, derived from the DB lookup
in decisions 2/3 — never from client input. The `session` callback copies
those onto `session.user`. Every request handler and guard reads `role` +
entity id from the server-verified session (`getServerSession`/`auth()`), not
from anything the client sends separately.

### 5. Guards as plain server-side functions, not middleware
`requireAdmin()` and `requireTutorOwning(groupId)` live in
`server/modules/auth` (or `server/shared` if reused beyond auth) as plain
async functions called at the top of each route handler, returning the
authorized session/entity or throwing/returning a 401/403. Alternative
considered: Next.js middleware for route-level protection — rejected because
middleware can't easily express per-resource ownership checks like
`requireTutorOwning(groupId)` (the `groupId` typically only becomes known
after parsing the request/path in the handler), and the project's rule is
that every route handler explicitly authenticates + authorizes. Fail closed:
any missing/invalid session, wrong role, or failed ownership check denies
access.

### 6. Ownership stub for `requireTutorOwning`
`requireTutorOwning(groupId)` calls an injected/lookup function
(`isGroupOwnedByTutor(tutorId, groupId)`) implemented in this change as a stub
(e.g. returns `false` or reads from an empty/no-op source) with unit tests
covering both branches. The groups change later replaces only the stub's
implementation with a real repository call — the guard's signature and
call sites don't change.

### 7. DB layer
`server/db/client.ts` exports a single `pg` `Pool`, configured from env vars.
Migrations are plain ordered SQL files under `server/db/migrations/`, applied
by a small runner script (`npm run db:migrate`). This change adds the first
two migrations: `admin_user` and `tutor` tables.

## Risks / Trade-offs

- **[Risk] Env-stored password hash for admin could be misconfigured (e.g.
  plaintext committed by mistake)** → Mitigation: document the expected
  format in `.env.example` as a hash, validate at startup that the value looks
  like a bcrypt/argon2 hash (not a bare password), never log it.
- **[Risk] Relying on Google's `hd` claim alone is insufficient/spoofable in
  some edge cases** → Mitigation: also check the email suffix explicitly
  server-side in `signIn`, independent of `hd`, and deny if either check
  fails.
- **[Risk] Stubbed `requireTutorOwning` could be forgotten and shipped as
  permanently denying/allowing everything once groups exist** → Mitigation:
  the groups change's tasks must include swapping the stub for the real
  lookup as an explicit task; add a TODO/tracked comment referencing that
  change.
- **[Trade-off] JWT sessions vs. DB-backed sessions**: JWT avoids a session
  table and DB round-trip per request, at the cost of not being able to
  instantly revoke a live session (e.g. if a tutor row is deleted mid-session).
  Accepted for v1; short JWT expiry limits exposure.

## Migration Plan

1. Add `server/db/client.ts` (pool) and the migration runner.
2. Add migrations for `admin_user` and `tutor`.
3. Seed the single admin row (via env-driven bootstrap, not a UI).
4. Implement `server/modules/auth` (service, repository, guards, schema,
   tests).
5. Wire `app/api/auth/[...nextauth]`.
6. Build the login UI under `app/(auth)`.
7. No data migration/rollback concerns — this is additive, no existing rows
   to migrate.

## Open Questions

- Exact admin bootstrap mechanism: compare against an env-provided hash
  directly, vs. a one-time seed script that hashes an env plaintext password
  once at startup and stores it in `admin_user`. Leaning toward the latter
  (a real `admin_user` row) for consistency with how `tutor` rows work and to
  keep the guards' "look up entity by id" pattern uniform — to confirm during
  task breakdown.
- JWT/session expiry duration — to pick a value during implementation (e.g.
  Auth.js default vs. a shorter custom value for the admin role).
