## Context

Tutor sign-in currently requires two conditions: the Google `hd` claim /
email suffix equals `insbaixcamp.cat`, **and** a matching `tutor` row exists.
In practice the second condition alone is already sufficient to keep out
anyone not explicitly curated by an admin — the `tutor` table is populated
only by admin action (per `project.md`), never by self-registration. The
domain check adds no additional access control, only friction: it blocks a
legitimately-registered tutor who doesn't have (or hasn't linked) a
`@insbaixcamp.cat` Google Workspace account. This is also why a dev-only
`AUTH_DEV_ALLOWED_EMAILS` bypass had to be hacked in ad hoc during local
testing — a sign the underlying rule was already the wrong shape.

## Goals / Non-Goals

**Goals:**
- Make the `tutor` row the sole authorization source for tutor Google
  sign-in, in every environment (not just dev).
- Remove now-unnecessary code paths: the `hd` provider param and the
  dev-only allowlist bypass.
- Keep the guarantee that sign-in is fail-closed: no row, no session,
  regardless of which Google account authenticates.

**Non-Goals:**
- Changing how `tutor` rows are created/managed (still admin-only, out of
  scope here — no admin UI exists yet).
- Any change to the admin credentials login, session shape, or
  `requireAdmin`/`requireTutorOwning` guards.
- Rate-limiting or additional anti-abuse controls on the sign-in endpoint —
  not introduced by this change, and not newly needed by it either, since
  the DB row check is exactly as strict as before.

## Decisions

### 1. Drop the domain/`hd` check entirely, keep only `findTutorByEmail`
`authorizeTutorSignIn` becomes a single lookup: if `findTutorByEmail(email)`
returns a row, authorize; otherwise deny. Alternative considered: keep the
domain check as a secondary hint (log-only, non-blocking) — rejected, it adds
code and a false sense of extra security for no real gain, since the `tutor`
row is already the actual gate. Simpler is more auditable here.

### 2. Remove the `hd` authorization param from the Google provider
Since domain is no longer enforced server-side, hinting Google's account
chooser toward `insbaixcamp.cat` would be misleading (implying a restriction
that no longer exists) and would actively get in the way of the personal-
Gmail case this change is meant to support. Removing it also means the
provider config no longer needs an environment-dependent branch.

### 3. Delete `AUTH_DEV_ALLOWED_EMAILS` outright, not just stop reading it
The dev-only bypass becomes redundant the moment production allows any
Google account with a matching `tutor` row — keeping unused dead code and an
unused env var around would only invite confusion about which mechanism is
actually in effect. Remove the env var from `.env`/`.env.example` and the
conditional in `next-auth.config.ts` in the same change that removes its
reason for existing.

## Risks / Trade-offs

- **[Risk] Any Google account (not just Workspace) can now authenticate as a
  tutor if an admin's `tutor` row happens to use that email** → Mitigation:
  this is the intended new model — the row itself, not the domain, is the
  trust boundary; keeping tutor-row management admin-only (already the case)
  is what keeps this safe.
- **[Risk] Someone could misread this as "authentication got weaker"** →
  Mitigation: the proposal and spec scenario changes make explicit that the
  domain check was never a second independent gate, only a redundant one;
  the fail-closed guarantee (no row → no session) is unchanged.
- **[Trade-off] Losing the `hd`-driven account-chooser hint** means a tutor
  signing in with Google may see all their Google accounts in the picker
  instead of being nudged toward a school one — acceptable since the school
  account is no longer privileged over any other in this model.

## Migration Plan

1. Update `auth.service.ts`: simplify `authorizeTutorSignIn` to the single
   `findTutorByEmail` check; delete `hasAllowedTutorDomain` and
   `devAllowedEmails`.
2. Update `next-auth.config.ts`: remove the `hd` authorization param and its
   `AUTH_DEV_ALLOWED_EMAILS`-based conditional.
3. Remove `AUTH_DEV_ALLOWED_EMAILS` from `.env` and `.env.example`.
4. Update `auth.service.test.ts` to cover the new allow-list-only behavior
   (any domain + matching row → authorized; any domain without a row →
   denied), removing the now-obsolete domain-mismatch test cases.
5. No data migration — `tutor` table and rows are unchanged. No rollback
   concern beyond reverting the code diff if needed.

## Open Questions

None outstanding — behavior is fully determined by the proposal.
