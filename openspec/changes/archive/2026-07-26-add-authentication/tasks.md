## 1. Database foundation

- [x] 1.1 Add `server/db/client.ts` exporting a single `pg` `Pool`, configured
      from env vars
- [x] 1.2 Add a migration runner (script + `npm run db:migrate`) that applies
      ordered SQL files from `server/db/migrations/`
- [x] 1.3 Add migration creating the `admin_user` table
- [x] 1.4 Add migration creating the `tutor` table (first name, last name,
      email, unique on email)
- [x] 1.5 Add an env-driven bootstrap step that seeds the single admin row
      (email + password hash) if it doesn't already exist

## 2. Auth module — types, schema, repository

- [x] 2.1 Create `server/modules/auth/auth.types.ts` (domain types: `Role`,
      `AdminUser`, `Tutor`, `SessionUser`)
- [x] 2.2 Create `server/modules/auth/auth.schema.ts` (zod schemas for
      credentials login input)
- [x] 2.3 Create `server/modules/auth/auth.repository.ts`: raw parameterized
      SQL to fetch `admin_user` by email and `tutor` by email
- [x] 2.4 Write repository tests against a test database

## 3. Auth module — service and guards

- [x] 3.1 Create `server/modules/auth/auth.service.ts`: verify admin
      credentials (argon2/bcrypt compare against stored hash)
- [x] 3.2 Add service function validating the tutor's Google domain
      (`insbaixcamp.cat`, checked independently of the `hd` claim) and
      looking up the matching `tutor` row by email
- [x] 3.3 Implement `requireAdmin()` guard: fail closed unless session role
      is `admin`
- [x] 3.4 Implement a stubbed `isGroupOwnedByTutor(tutorId, groupId)`
      lookup (to be replaced by the groups change) and
      `requireTutorOwning(groupId)` guard built on top of it, failing closed
      unless session role is `tutor` and the stub reports ownership
- [x] 3.5 Unit-test the service (credential verification, domain/tutor-row
      checks) and both guards (allow/deny branches, including the stub's
      both outcomes)

## 4. Auth.js wiring

- [x] 4.1 Add `app/api/auth/[...nextauth]/route.ts` registering
      `CredentialsProvider` (delegating `authorize()` to `auth.service`) and
      `GoogleProvider`
- [x] 4.2 Implement the `signIn` callback: for Google sign-ins, re-validate
      the `insbaixcamp.cat` domain server-side and deny if no matching
      `tutor` row exists
- [x] 4.3 Implement the `jwt` callback: stamp `role` and the entity id
      (`adminId`/`tutorId`) onto the token from the server-side lookup
- [x] 4.4 Implement the `session` callback: expose `role` and entity id on
      `session.user`
- [x] 4.5 Configure session/JWT expiry

## 5. Login UI

- [x] 5.1 Add `app/(auth)/login` page with Catalan-facing admin login form
      (email/username + password)
- [x] 5.2 Add a "Sign in with Google" entry point for tutors on the same or
      an adjacent page
- [x] 5.3 Wire both forms to Auth.js sign-in and surface login errors
      (invalid credentials, denied domain, unknown tutor) in Catalan

## 6. Config and docs

- [x] 6.1 Update `.env.example` with admin seed vars, Google OAuth
      client id/secret, and the NextAuth secret
- [x] 6.2 Run full test suite (`npm run test`) and confirm auth
      unit/repository tests pass (repository tests require a live
      Postgres via `DATABASE_URL`; unit tests for service/guards pass
      standalone — see note below)
