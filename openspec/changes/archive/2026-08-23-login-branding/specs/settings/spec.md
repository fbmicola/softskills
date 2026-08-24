## ADDED Requirements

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
