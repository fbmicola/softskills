## ADDED Requirements

### Requirement: Tutor theming preferences are persisted per tutor
The system SHALL persist each tutor's theming preferences (accent colour and
density) in a `tutor_preferences` table with a 1:1 relationship to `tutor`.
If no preferences row exists for a tutor when it is first read or written,
the system SHALL create one with default values (institute green `#1D9E75`
accent, `comfortable` density) rather than erroring.

#### Scenario: Reading preferences for a tutor with no existing row
- **WHEN** a tutor's preferences are read for the first time and no
  `tutor_preferences` row exists for them
- **THEN** the system creates a default row (institute green accent,
  comfortable density) and returns it

#### Scenario: Reading preferences for a tutor with an existing row
- **WHEN** a tutor's preferences are read and a `tutor_preferences` row
  already exists for them
- **THEN** the system returns the stored values, not the defaults

### Requirement: A tutor can change their own accent colour and density
The system SHALL allow a tutor to update their own accent colour and density
preference, and SHALL reject any attempt to read or update another tutor's
preferences. Updated preferences SHALL apply immediately across the whole
application, not per screen.

#### Scenario: A tutor updates their own accent colour
- **WHEN** an authenticated tutor submits a new accent colour for their own
  preferences
- **THEN** the system persists the new value and it is reflected on
  subsequent page loads across the application

#### Scenario: A tutor updates their own density
- **WHEN** an authenticated tutor switches their density preference between
  `comfortable` and `compact`
- **THEN** the system persists the new value and every screen reflects the
  new spacing/control-height without screen-specific overrides

#### Scenario: A tutor cannot read or modify another tutor's preferences
- **WHEN** an authenticated tutor attempts to read or update the
  `tutor_preferences` row belonging to a different tutor
- **THEN** the system denies the request

### Requirement: Theming applies globally at runtime via tokens
The system SHALL apply the signed-in tutor's accent colour by overriding the
`--accent` design token (and its derived tints) at runtime, and SHALL apply
the density preference via a `data-density` attribute that remaps
spacing/control-height tokens. Components SHALL NOT implement their own
per-screen density or accent logic.

#### Scenario: Accent override re-themes the whole app from one value
- **WHEN** a tutor's stored accent colour differs from the default
- **THEN** the `--accent` token (and its derived tints) is overridden at
  render time from that single stored value, re-theming every component that
  reads the token

#### Scenario: Density override remaps spacing without component-level changes
- **WHEN** a tutor's stored density is `compact`
- **THEN** the root element carries `data-density="compact"` and
  spacing/control-height tokens resolve to their compact values everywhere,
  with no component setting a fixed padding that ignores density
