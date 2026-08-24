# settings Specification

## Purpose

Stores global, admin-editable application settings that apply to every user
and session, as a singleton row rather than per-user preferences.

## Requirements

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

### Requirement: Institute logo is a global, admin-editable setting
The system SHALL store an optional institute logo as part of the singleton
app settings: `logo` (binary image bytes, nullable) and `logo_mime_type`
(nullable). `NULL` in both columns means no logo is configured. Only an
admin session (`requireAdmin`) SHALL be able to upload or remove the logo.
The uploaded file SHALL be validated by its actual content (not the
client-declared content type) as JPEG or PNG, and SHALL be rejected above a
500 KB size limit.

#### Scenario: An admin uploads a valid logo
- **WHEN** an admin submits a JPEG or PNG file of 500 KB or less as the
  institute logo
- **THEN** the system stores the bytes and mime type, and subsequent reads
  return the new logo

#### Scenario: An admin uploads an invalid or oversized file
- **WHEN** an admin submits a file that is not a JPEG/PNG, or exceeds 500 KB
- **THEN** the system rejects the upload with a clear, plain-Catalan
  message and the stored logo (if any) remains unchanged

#### Scenario: A non-admin cannot upload or remove the logo
- **WHEN** a non-admin session attempts to upload or remove the logo
- **THEN** the system denies the request and the stored logo is unchanged

#### Scenario: An admin removes the configured logo
- **WHEN** an admin removes the institute logo
- **THEN** the system clears both the logo bytes and mime type back to
  `NULL`, and subsequent reads reflect no logo configured

### Requirement: The logo is publicly readable without authentication
The system SHALL expose the currently configured logo through a dedicated
endpoint that requires no session — the logo is the institute's public
branding, not sensitive data, and unauthenticated screens (e.g. the login
screen) need to render it. This endpoint SHALL be the **only**
unauthenticated read in the `settings` capability: it SHALL return solely
the logo bytes and mime type, never any other `app_settings` field, and
every other setting (e.g. the idle timeout) SHALL keep requiring a session
to read or write, unchanged by this requirement. The response SHALL use the
stored mime type as its `Content-Type` and SHALL include
`X-Content-Type-Options: nosniff`. When no logo is configured, the endpoint
SHALL respond with `404` rather than an empty or placeholder image.

#### Scenario: Reading the logo without a session
- **WHEN** any request, authenticated or not, requests the logo endpoint
  while a logo is configured
- **THEN** the system returns the logo bytes with the correct `Content-Type`
  and `X-Content-Type-Options: nosniff`, regardless of session state

#### Scenario: Reading the logo when none is configured
- **WHEN** any request requests the logo endpoint while no logo is
  configured
- **THEN** the system responds with `404`

#### Scenario: Every other setting still requires a session
- **WHEN** any request attempts to read or write a non-logo `app_settings`
  field (e.g. the idle timeout) without a session, or attempts to write the
  logo without an admin session
- **THEN** the system denies the request exactly as before this change —
  only the logo `GET` is unauthenticated

### Requirement: Google sign-in button carries the official Google mark
The login screen's Google sign-in option SHALL display the official Google
"G" mark (the standard 4-colour glyph, unmodified colours) alongside its
label. The mark SHALL be rendered without any external network request
(e.g. an inline vector asset), so it does not depend on a third-party asset
host being reachable.

#### Scenario: Google button renders the official mark
- **WHEN** the login screen renders the Google sign-in option
- **THEN** the button displays the unmodified, official 4-colour Google "G"
  mark next to its label

### Requirement: Login screen displays the configured institute logo, or the app name as a fallback
The login screen SHALL render the institute logo (sourced from the public
logo endpoint) above the email/password form, when one is configured. When
the logo endpoint responds `404` (no logo configured), the login screen
SHALL render the application's name as text in its place, rather than a
broken-image indicator or nothing at all.

#### Scenario: A logo is configured
- **WHEN** the admin has configured an institute logo
- **THEN** the login screen displays it above the credentials form

#### Scenario: No logo is configured
- **WHEN** no institute logo is configured
- **THEN** the login screen displays the application's name as text above
  the credentials form, with no broken-image indicator

### Requirement: Global admin config lives in the shared preferences screen
Admin-only global settings (the idle timeout, the institute logo) SHALL be
administered from the same "Configuració" screen every user reaches from
the sidebar, as admin-only sections visible only to admin sessions. The
system SHALL NOT provide a separate, standalone admin screen for these
settings. Non-admin sessions SHALL see the same screen with only the
personal-preference sections (accent colour, density, feedback template),
receiving no admin-only data.

#### Scenario: An admin opens the settings screen
- **WHEN** an admin session opens the "Configuració" screen
- **THEN** it shows both the personal-preference sections and the admin-only
  sections (idle timeout, institute logo)

#### Scenario: A non-admin opens the settings screen
- **WHEN** a non-admin session opens the "Configuració" screen
- **THEN** it shows only the personal-preference sections, and the server
  sends no idle-timeout or logo data to that session

#### Scenario: No standalone admin settings screen exists
- **WHEN** any request is made for a dedicated admin-only settings screen
  separate from "Configuració"
- **THEN** the system provides no such screen or navigation entry

### Requirement: The institute logo displays at its real size
Wherever the institute logo is rendered — the login screen and the admin
settings preview — it SHALL display at its intrinsic size, constrained only
by a maximum width equal to its container's width (with height scaling
proportionally). It SHALL never be enlarged beyond its intrinsic size, and
SHALL never be cropped; it SHALL only ever shrink, and only when its
intrinsic width would otherwise exceed the container's width. The displayed
size is determined solely by the dimensions of the file the admin uploaded.

#### Scenario: A small logo displays at its natural size
- **WHEN** the configured logo's intrinsic width is smaller than its
  container
- **THEN** it renders at its full intrinsic size, neither enlarged nor
  shrunk

#### Scenario: A wide logo shrinks to fit its container
- **WHEN** the configured logo's intrinsic width exceeds its container's
  width
- **THEN** it is scaled down proportionally (width and height together)
  until it fits the container's width, and is never cropped
