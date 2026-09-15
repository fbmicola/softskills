# auth Specification

## Purpose

Authenticates any user in the system — local (Credentials provider) or
Google, admin or not — against the single `users` table (see the `users`
capability), which is the sole identity source: sign-in is not split by user
type, only by each row's `login_method` and `is_admin` flag. Provides the
server-side session shape (`userId`, `isAdmin`) and the authorization guards
(`requireAdmin`, `requireGroupWrite`, `requireGroupRead`) every other module
builds on, deriving per-group tutor/observer roles from the `groups`
capability's data model.

## Requirements

### Requirement: Local login for any user
The system SHALL authenticate any user whose `users` row has
`login_method = 'local'` via a Credentials provider — not only a single
superadmin. The password SHALL be stored only as a strong hash (argon2 or
bcrypt); the system SHALL never store or log the plaintext password. A
bootstrap admin user SHALL be seeded from environment variables so the
system is usable before any admin creates further users; there SHALL be no
public self-signup endpoint for local users.

#### Scenario: Successful local login for any local user
- **WHEN** a user with `login_method = 'local'` submits the correct email
  and password
- **THEN** the system verifies the password against the stored hash and
  establishes a session for that user, regardless of whether the user is an
  admin

#### Scenario: Failed local login with wrong password
- **WHEN** a user submits an incorrect password for a `login_method = 'local'`
  account
- **THEN** the system denies the login and does not establish a session

#### Scenario: No public signup flow exists
- **WHEN** any request attempts to create a new local user account through a
  public endpoint
- **THEN** the system provides no such endpoint; local user accounts
  (including the bootstrap admin) only originate from environment-seeded
  configuration or admin-driven creation

### Requirement: Google login by DB allow-list
The system SHALL authenticate users via the Google provider. Authorization
SHALL be based solely on whether a matching `users` row exists for the
authenticated email with `login_method = 'google'` — the system SHALL NOT
restrict or condition sign-in on the account's domain, hosted-domain (`hd`)
claim, or email suffix.

#### Scenario: Successful Google login with a registered user
- **WHEN** a user authenticates with Google using an email that matches a
  `users` row with `login_method = 'google'`
- **THEN** the system establishes a session for that user, regardless of the
  account's domain

#### Scenario: No matching user row
- **WHEN** a user authenticates with Google using an email that has no
  matching `users` row
- **THEN** the system denies sign-in

#### Scenario: Matching row with the wrong login method
- **WHEN** a user authenticates with Google using an email that matches a
  `users` row whose `login_method` is `local`
- **THEN** the system denies sign-in via Google for that row

### Requirement: Server-derived session with user id and admin flag
The system SHALL issue JWT-based sessions that carry the authenticated
user's `userId` and `isAdmin` flag. Per-group roles (tutor/observer) SHALL
NOT be embedded in the session; they SHALL be resolved server-side from the
`groups`/`group_observers` tables on each request that needs them. The
server SHALL always re-derive authorization from the server-verified
session and fresh per-group lookups; client-supplied `userId`, `isAdmin`, or
role values SHALL never be used to make access-control decisions.

#### Scenario: Session carries user id and admin flag
- **WHEN** a user successfully signs in, whether local or Google
- **THEN** the resulting session includes `userId` and `isAdmin`, and does
  not embed any per-group tutor/observer role

#### Scenario: Client-supplied identity or role values are ignored
- **WHEN** a request includes a `userId`, `isAdmin`, or role value in its
  body, query, or headers that differs from the server-verified session or
  a fresh per-group lookup
- **THEN** the system uses only the server-verified session and server-side
  lookups to authorize the request, ignoring the client-supplied values

### Requirement: Reusable fail-closed authorization guards
The system SHALL provide reusable server-side guards — `requireAdmin()`,
`requireGroupWrite(groupId)`, and `requireGroupRead(groupId)` — usable by
any route handler. All three SHALL fail closed: absent, invalid, or
insufficiently privileged sessions SHALL be denied by default.
`requireGroupWrite(groupId)` SHALL pass if the session is an admin, or if
the session's user is the group's tutor. `requireGroupRead(groupId)` SHALL
pass if `requireGroupWrite(groupId)` would pass, or if the session's user
is one of the group's observers. Admin access SHALL take precedence over
and encompass both group-level checks.

#### Scenario: requireAdmin allows an admin session
- **WHEN** a route handler calls `requireAdmin()` with a session whose
  `isAdmin` is `true`
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireAdmin denies a non-admin session
- **WHEN** a route handler calls `requireAdmin()` with a missing session or
  a session whose `isAdmin` is `false`
- **THEN** the guard denies the request and the handler does not proceed

#### Scenario: requireGroupWrite allows the group's tutor
- **WHEN** a route handler calls `requireGroupWrite(groupId)` with a
  non-admin session whose user is that group's tutor
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireGroupWrite allows an admin regardless of tutor status
- **WHEN** a route handler calls `requireGroupWrite(groupId)` with a session
  whose `isAdmin` is `true`, even if that user is not the group's tutor
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireGroupWrite denies a non-admin, non-tutor session
- **WHEN** a route handler calls `requireGroupWrite(groupId)` with a
  non-admin session whose user is neither the group's tutor nor an admin
- **THEN** the guard denies the request and the handler does not proceed

#### Scenario: requireGroupRead allows the group's observer
- **WHEN** a route handler calls `requireGroupRead(groupId)` with a
  non-admin, non-tutor session whose user is one of the group's observers
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireGroupRead allows anyone requireGroupWrite would allow
- **WHEN** a route handler calls `requireGroupRead(groupId)` with a session
  that would pass `requireGroupWrite(groupId)` (admin or the group's tutor)
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireGroupRead denies an unrelated session
- **WHEN** a route handler calls `requireGroupRead(groupId)` with a
  non-admin session whose user is neither the group's tutor nor one of its
  observers
- **THEN** the guard denies the request and the handler does not proceed

### Requirement: Session invalidates after a configurable idle window
In addition to the session's fixed 8-hour ceiling, the system SHALL
invalidate a session server-side once it has been idle for longer than the
globally configured idle timeout (see the `settings` capability). Idleness
SHALL be measured from the session's last recorded genuine user activity,
not from background or passive session reads. When a session is found idle
beyond the timeout, the server SHALL treat it exactly as it treats a missing
session — no `user` on the session object — so every existing server-side
guard (`requireAdmin`, `requireGroupWrite`, `requireGroupRead`) and the
authenticated layout's redirect fail closed without any guard-specific
change. The 8-hour session ceiling SHALL remain in effect regardless of idle
activity.

#### Scenario: An idle session is invalidated server-side
- **WHEN** a session's last recorded activity is older than the configured
  idle timeout
- **THEN** the server treats the session as absent — no `user` is present —
  and every guard denies the request exactly as it would for no session

#### Scenario: Recent activity keeps the session alive
- **WHEN** a session's last recorded activity is within the configured idle
  timeout
- **THEN** the session remains valid and requests proceed normally

#### Scenario: A passive session read does not itself count as activity
- **WHEN** the server reads a session on the user's behalf without any
  associated genuine user interaction (e.g. a server component rendering a
  page)
- **THEN** that read alone does not reset the idle clock

#### Scenario: The 8-hour ceiling still applies regardless of activity
- **WHEN** a session has been continuously active well within the idle
  timeout for its entire duration
- **THEN** the session still expires once it reaches the fixed 8-hour
  ceiling

### Requirement: The client watches for inactivity and signs out with a warning
The authenticated client SHALL track real user interaction (throttled, not
on every event) and warn the user in-app approximately one minute before
the configured idle timeout is reached. Once the timeout is reached without
further activity, the client SHALL sign the user out and redirect to the
login screen with a message stating the session was closed due to
inactivity. Genuine user interaction on any open tab SHALL be reflected
across every other open tab of the same browser, so no tab times out early
while another tab is actively in use, and a sign-out in one tab SHALL sign
out every other open tab.

#### Scenario: A warning appears before automatic logout
- **WHEN** the client has been idle for approximately one minute less than
  the configured timeout
- **THEN** an in-app warning is shown before the session is closed

#### Scenario: Reaching the timeout signs the user out with a clear message
- **WHEN** the client remains idle until the configured timeout is reached
- **THEN** the system signs the user out and redirects to the login screen
  showing a message that the session was closed due to inactivity

#### Scenario: Activity in one tab keeps every tab's session alive
- **WHEN** a user interacts with one open tab while another tab of the same
  session sits idle
- **THEN** the idle tab's countdown is reset by the other tab's activity and
  it does not time out independently

#### Scenario: Signing out in one tab signs out every tab
- **WHEN** the session is signed out (by idle timeout or manually) in one
  open tab
- **THEN** every other open tab of the same session is also signed out

### Requirement: Local login rate limiting
The system SHALL rate-limit the Credentials (local) sign-in attempt by
client IP. After 5 consecutive failed attempts from the same IP within a
15-minute window, the system SHALL reject further Credentials sign-in
attempts from that IP for 15 minutes, without checking the submitted
credentials, and SHALL return the Catalan message "Has superat el nombre
màxim d'intents. Torna-ho a provar d'aquí 15 minuts." A successful sign-in
from an IP SHALL reset that IP's failed-attempt counter. The client IP SHALL
be read from the `x-forwarded-for` header (first entry) or, if absent, the
`x-real-ip` header; if neither is present the system SHALL use the literal
value `"unknown"` as the IP key. This limit SHALL apply only to the
Credentials provider — the Google provider is exempt, as Google already
throttles sign-in attempts on its own sign-in page. Attempt counters and
lockouts SHALL be tracked in-memory (no database table, no external store)
and are not required to persist across a server restart.

#### Scenario: Sixth consecutive failed attempt locks out the IP
- **WHEN** an IP has 5 failed Credentials sign-in attempts within the last
  15 minutes and submits a 6th attempt with any credentials
- **THEN** the system rejects the attempt without verifying the credentials
  and returns the message "Has superat el nombre màxim d'intents. Torna-ho
  a provar d'aquí 15 minuts."

#### Scenario: Successful login resets the counter
- **WHEN** an IP has 3 failed Credentials sign-in attempts and then submits
  valid credentials
- **THEN** the sign-in succeeds and that IP's failed-attempt counter is
  reset to zero

#### Scenario: Lockout expires after 15 minutes
- **WHEN** an IP was locked out and 15 minutes have elapsed since the
  lockout started
- **THEN** the system accepts a new Credentials sign-in attempt from that IP
  and evaluates the submitted credentials normally

#### Scenario: Missing IP headers fall back to a shared "unknown" key
- **WHEN** a Credentials sign-in request carries neither an
  `x-forwarded-for` nor an `x-real-ip` header
- **THEN** the system tracks that attempt under the IP key `"unknown"`

#### Scenario: Google sign-in is not subject to this limit
- **WHEN** a user repeatedly fails Google sign-in
- **THEN** the system does not lock out or rate-limit the Google provider
  based on this requirement
