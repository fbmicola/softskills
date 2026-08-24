# user-preferences Specification

## Purpose

Defines per-user, self-managed preferences: UI personalization (accent
colour, density, sidebar collapsed state) and each user's optional feedback
email template (salutation, intro, closing) used to seed the prose of
outgoing feedback emails when that user is the tutor of the sending group.

## Requirements

### Requirement: Preferences are per-user and self-managed
The system SHALL store one preferences row per user (`user_preferences`,
keyed by `user_id`) and SHALL allow a session to read and update only its own
row — not any other user's — regardless of admin status. A user with no row
yet SHALL be given a row with system defaults on first read.

#### Scenario: A user reads their own preferences
- **WHEN** an authenticated user requests their preferences
- **THEN** the system returns that user's row, creating it with defaults
  first if none exists yet

#### Scenario: A user cannot read or update another user's preferences
- **WHEN** a session attempts to read or update preferences scoped to a
  different user
- **THEN** the system only ever acts on the requesting session's own row —
  there is no endpoint parameterized by another user's id

### Requirement: Accent colour, density, and sidebar state are user preferences
The system SHALL store, per user: an `accentColor` (6-digit hex, default the
institute green `#1D9E75`), a `density` (`"comfortable"` default or
`"compact"`), and `sidebarCollapsed` (boolean, default `false`). A partial
update SHALL only change the fields supplied, leaving the others as they were.

#### Scenario: Updating one field leaves the others unchanged
- **WHEN** a user updates only their `density`
- **THEN** their `accentColor` and `sidebarCollapsed` remain whatever they
  were before the update

#### Scenario: An invalid accent colour is rejected
- **WHEN** a user submits an `accentColor` that is not a valid 6-digit hex
  colour
- **THEN** the system rejects the update with a clear message and changes
  nothing

### Requirement: A user's feedback email template is a per-user preference
The system SHALL store, per user, an optional feedback email template:
`feedbackSalutation`, `feedbackIntro`, and an optional `feedbackClosing` —
each plain text, capped at a reasonable length (500 characters), used as the
prose seed for that user's outgoing feedback emails when they are the tutor
of the sending group (see the `feedback` capability). A field left `NULL` or
empty SHALL mean "use the system default text" for that slot — never an
empty or missing line in a sent email. Saving a value SHALL be a distinct
operation from "not supplied": an update SHALL be able to explicitly reset a
field back to `NULL` (its default), which SHALL differ from omitting that
field entirely from the update (which leaves the stored value unchanged).

The only placeholders permitted inside these fields are `{nom}` (the
recipient student's first name) and `{grup}` (the group's name). The system
SHALL reject a save containing any other `{...}`-bracketed token with a
clear, plain-Catalan message, rather than storing it and leaving it
unsubstituted in a live email.

#### Scenario: An unset template field falls back to the system default
- **WHEN** a user has never set (or has reset) their `feedbackIntro`
- **THEN** their feedback emails use the system default introduction text

#### Scenario: A saved template field is used verbatim, placeholders substituted
- **WHEN** a user has set a `feedbackSalutation` containing `{nom}`
- **THEN** their feedback emails use that text with `{nom}` replaced by each
  recipient student's first name

#### Scenario: Resetting a field differs from not supplying it
- **WHEN** a user explicitly resets `feedbackClosing` to its default
- **THEN** the stored value becomes `NULL`, distinct from a request that
  simply didn't include `feedbackClosing` (which would leave any previously
  saved value untouched)

#### Scenario: An unknown placeholder is rejected at save time
- **WHEN** a user attempts to save a template field containing a
  `{...}`-bracketed token other than `{nom}` or `{grup}`
- **THEN** the system rejects the save with a clear message and stores
  nothing, so no live email can ever contain an unsubstituted placeholder

#### Scenario: A field over the length limit is rejected
- **WHEN** a user attempts to save a template field longer than the allowed
  length
- **THEN** the system rejects the save with a clear message
