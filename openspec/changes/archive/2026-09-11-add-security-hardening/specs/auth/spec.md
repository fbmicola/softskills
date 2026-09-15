## ADDED Requirements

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
