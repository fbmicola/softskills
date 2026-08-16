## ADDED Requirements

### Requirement: Admin login with local credentials
The system SHALL authenticate the admin superuser via a Credentials provider
using a locally stored identity (not Google OAuth). The admin password SHALL
be stored only as a strong hash (argon2 or bcrypt); the system SHALL never
store or log the plaintext password. Exactly one admin identity SHALL exist,
seeded from environment variables rather than a signup/registration flow.

#### Scenario: Successful admin login
- **WHEN** the admin submits the correct email/username and password
- **THEN** the system verifies the password against the stored hash and
  establishes a session with `role: admin`

#### Scenario: Failed admin login with wrong password
- **WHEN** the admin submits an incorrect password
- **THEN** the system denies the login and does not establish a session

#### Scenario: No admin signup flow exists
- **WHEN** any request attempts to create a new admin account through a
  public endpoint
- **THEN** the system provides no such endpoint; the admin identity only
  originates from environment-seeded configuration

### Requirement: Tutor login with Google restricted to insbaixcamp.cat
The system SHALL authenticate tutors via the Google provider. The system
SHALL restrict sign-in to accounts on the `insbaixcamp.cat` domain, and SHALL
re-validate this restriction server-side on every sign-in — never trusting a
client-supplied domain or claim. A tutor SHALL only be granted a session if a
matching `tutor` row already exists for the authenticated email; otherwise
sign-in SHALL be denied.

#### Scenario: Successful tutor login
- **WHEN** a user authenticates with Google using an `@insbaixcamp.cat`
  account that has a matching `tutor` row
- **THEN** the system establishes a session with `role: tutor` and the
  matching `tutorId`

#### Scenario: Google account outside the allowed domain
- **WHEN** a user authenticates with Google using an account whose domain is
  not `insbaixcamp.cat`
- **THEN** the system denies sign-in server-side, regardless of any
  client-supplied domain claim

#### Scenario: Allowed domain but no tutor row
- **WHEN** a user authenticates with Google using an `@insbaixcamp.cat`
  account that has no matching `tutor` row
- **THEN** the system denies sign-in

### Requirement: Server-derived session with role and entity id
The system SHALL issue JWT-based sessions that carry the authenticated
`role` (`admin | tutor`) and the corresponding entity id (`adminId` or
`tutorId`). The server SHALL always re-derive authorization from the
server-verified session on every request; client-supplied role or id values
SHALL never be used to make access-control decisions.

#### Scenario: Session carries role and entity id
- **WHEN** a user successfully signs in as either admin or tutor
- **THEN** the resulting session token includes `role` and the matching
  entity id (`adminId` for admin, `tutorId` for tutor)

#### Scenario: Client-supplied role is ignored
- **WHEN** a request includes a role or entity id value in its body, query,
  or headers that differs from the server-verified session
- **THEN** the system uses only the server-verified session values to
  authorize the request, ignoring the client-supplied values

### Requirement: Reusable fail-closed authorization guards
The system SHALL provide reusable server-side guards — `requireAdmin()` and
`requireTutorOwning(groupId)` — usable by any route handler. Both guards
SHALL fail closed: absent, invalid, or insufficiently privileged sessions
SHALL be denied by default rather than allowed. `requireTutorOwning(groupId)`
SHALL check both that the session role is `tutor` and that the tutor owns
the given group, via an ownership lookup that is implemented as a stub in
this change (since groups do not yet exist) and is expected to be replaced
with a real lookup once group data exists, without changing the guard's
signature.

#### Scenario: requireAdmin allows an admin session
- **WHEN** a route handler calls `requireAdmin()` with a valid session whose
  role is `admin`
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireAdmin denies a non-admin session
- **WHEN** a route handler calls `requireAdmin()` with a missing session or
  a session whose role is not `admin`
- **THEN** the guard denies the request and the handler does not proceed

#### Scenario: requireTutorOwning allows a tutor who owns the group (stub)
- **WHEN** a route handler calls `requireTutorOwning(groupId)` with a valid
  tutor session and the stubbed ownership lookup reports that tutor as the
  owner of `groupId`
- **THEN** the guard resolves successfully and the handler proceeds

#### Scenario: requireTutorOwning denies a tutor who does not own the group
- **WHEN** a route handler calls `requireTutorOwning(groupId)` with a valid
  tutor session and the stubbed ownership lookup reports that tutor as not
  the owner of `groupId`
- **THEN** the guard denies the request and the handler does not proceed

#### Scenario: requireTutorOwning denies a non-tutor session
- **WHEN** a route handler calls `requireTutorOwning(groupId)` with a
  missing session or a session whose role is not `tutor`
- **THEN** the guard denies the request and the handler does not proceed
