## ADDED Requirements

### Requirement: Single users table as the sole identity source
The system SHALL store every person who can sign in as a row in a single
`users` table, with fields: `id`, `email` (unique), `first_name`,
`last_name`, `login_method` (`local` | `google`), `password_hash`
(nullable, populated only for `local` users), and `is_admin` (boolean).
Login method and permissions SHALL be independent: a user's `login_method`
SHALL NOT determine or constrain their `is_admin` value or any per-group
role.

#### Scenario: A local user has a password hash and no Google-only constraint
- **WHEN** a user is created with `login_method = 'local'`
- **THEN** the row SHALL have a non-null `password_hash` and MAY have
  `is_admin` set to either `true` or `false`

#### Scenario: A Google user has no password hash
- **WHEN** a user is created with `login_method = 'google'`
- **THEN** the row's `password_hash` SHALL be null

#### Scenario: Email uniqueness is enforced
- **WHEN** an attempt is made to create a second `users` row with an email
  that already exists
- **THEN** the system rejects the creation

### Requirement: Bootstrap admin seeded from environment
The system SHALL seed exactly one admin user from environment variables on
startup if no matching row exists yet, so the system is usable before any
admin creates further users. This bootstrap mechanism SHALL be idempotent
(safe to run on every startup without duplicating the row).

#### Scenario: Bootstrap admin is created on first run
- **WHEN** the system starts and no `users` row exists for the
  environment-configured bootstrap admin email
- **THEN** the system creates a `users` row for that email with
  `is_admin = true` and `login_method = 'local'`

#### Scenario: Bootstrap is idempotent
- **WHEN** the system starts and a `users` row already exists for the
  environment-configured bootstrap admin email
- **THEN** the system does not create a duplicate or alter the existing row
