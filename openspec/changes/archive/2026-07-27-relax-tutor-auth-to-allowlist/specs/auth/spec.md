## RENAMED Requirements

- FROM: `### Requirement: Tutor login with Google restricted to insbaixcamp.cat`
- TO: `### Requirement: Tutor login with Google by DB allow-list`

## MODIFIED Requirements

### Requirement: Tutor login with Google by DB allow-list
The system SHALL authenticate tutors via the Google provider. Authorization
SHALL be based solely on whether a matching `tutor` row exists for the
authenticated email — the system SHALL NOT restrict or condition sign-in on
the account's domain, hosted-domain (`hd`) claim, or email suffix. A tutor
SHALL only be granted a session if a matching `tutor` row already exists for
the authenticated email; otherwise sign-in SHALL be denied.

#### Scenario: Successful tutor login with a registered email
- **WHEN** a user authenticates with Google using an email that has a
  matching `tutor` row
- **THEN** the system establishes a session with `role: tutor` and the
  matching `tutorId`, regardless of the account's domain

#### Scenario: No matching tutor row
- **WHEN** a user authenticates with Google using an email that has no
  matching `tutor` row
- **THEN** the system denies sign-in

#### Scenario: Non-organizational email with a registered tutor row
- **WHEN** a user authenticates with Google using an email outside
  `insbaixcamp.cat` (e.g. a personal Gmail account) that has a matching
  `tutor` row
- **THEN** the system establishes a session with `role: tutor` — the email's
  domain is not a factor in the decision
