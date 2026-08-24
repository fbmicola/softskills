## ADDED Requirements

### Requirement: App settings is a singleton
The system SHALL store global application settings in a single-row table
(`app_settings`), seeded with exactly one row by its migration. The
application SHALL NOT create additional rows; every read and write SHALL
operate on that one row.

#### Scenario: The settings table always has exactly one row
- **WHEN** the system reads or writes application settings at any point
  after the migration has run
- **THEN** exactly one `app_settings` row exists and is the one read or
  updated

### Requirement: Idle timeout is a global, admin-editable setting
The system SHALL store an `idle_timeout_minutes` value (integer, 1–120,
default 5) as part of the singleton app settings. Any authenticated session
SHALL be able to read the current value. Only an admin session
(`requireAdmin`) SHALL be able to update it. An update outside the 1–120
range SHALL be rejected with a clear, plain-Catalan message, and the stored
value SHALL remain unchanged.

#### Scenario: Any authenticated user can read the idle timeout
- **WHEN** any authenticated session requests the current idle timeout
- **THEN** the system returns the stored value

#### Scenario: An admin can update the idle timeout within range
- **WHEN** an admin submits a new `idle_timeout_minutes` value between 1
  and 120
- **THEN** the system stores the new value and subsequent reads reflect it

#### Scenario: A non-admin cannot update the idle timeout
- **WHEN** a non-admin session attempts to update the idle timeout
- **THEN** the system denies the request and the stored value is unchanged

#### Scenario: An out-of-range value is rejected
- **WHEN** an admin submits an `idle_timeout_minutes` value below 1 or
  above 120
- **THEN** the system rejects the update with a clear, plain-Catalan
  message and the stored value remains unchanged
