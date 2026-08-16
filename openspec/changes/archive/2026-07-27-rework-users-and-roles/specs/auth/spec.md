## RENAMED Requirements

- FROM: `### Requirement: Admin login with local credentials`
- TO: `### Requirement: Local login for any user`

- FROM: `### Requirement: Tutor login with Google by DB allow-list`
- TO: `### Requirement: Google login by DB allow-list`

- FROM: `### Requirement: Server-derived session with role and entity id`
- TO: `### Requirement: Server-derived session with user id and admin flag`

## MODIFIED Requirements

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
