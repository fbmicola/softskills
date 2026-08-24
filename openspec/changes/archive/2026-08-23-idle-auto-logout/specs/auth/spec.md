## ADDED Requirements

### Requirement: Session invalidates after a configurable idle window
In addition to the session's fixed 8-hour ceiling, the system SHALL
invalidate a session server-side once it has been idle for longer than the
globally configured idle timeout (see the `settings` capability). Idleness
SHALL be measured from the session's last recorded genuine user activity,
not from background or passive session reads. When a session is found idle
beyond the timeout, the server SHALL treat it exactly as it treats a missing
session — no `user` on the session object — so every existing server-side
guard (`requireAdmin`, `requireGroupWrite`, `requireGroupRead`) and the
authenticated layout's redirect fail closed without any guard-specific
change. The 8-hour session ceiling SHALL remain in effect regardless of idle
activity.

#### Scenario: An idle session is invalidated server-side
- **WHEN** a session's last recorded activity is older than the configured
  idle timeout
- **THEN** the server treats the session as absent — no `user` is present —
  and every guard denies the request exactly as it would for no session

#### Scenario: Recent activity keeps the session alive
- **WHEN** a session's last recorded activity is within the configured idle
  timeout
- **THEN** the session remains valid and requests proceed normally

#### Scenario: A passive session read does not itself count as activity
- **WHEN** the server reads a session on the user's behalf without any
  associated genuine user interaction (e.g. a server component rendering a
  page)
- **THEN** that read alone does not reset the idle clock

#### Scenario: The 8-hour ceiling still applies regardless of activity
- **WHEN** a session has been continuously active well within the idle
  timeout for its entire duration
- **THEN** the session still expires once it reaches the fixed 8-hour
  ceiling

### Requirement: The client watches for inactivity and signs out with a warning
The authenticated client SHALL track real user interaction (throttled, not
on every event) and warn the user in-app approximately one minute before
the configured idle timeout is reached. Once the timeout is reached without
further activity, the client SHALL sign the user out and redirect to the
login screen with a message stating the session was closed due to
inactivity. Genuine user interaction on any open tab SHALL be reflected
across every other open tab of the same browser, so no tab times out early
while another tab is actively in use, and a sign-out in one tab SHALL sign
out every other open tab.

#### Scenario: A warning appears before automatic logout
- **WHEN** the client has been idle for approximately one minute less than
  the configured timeout
- **THEN** an in-app warning is shown before the session is closed

#### Scenario: Reaching the timeout signs the user out with a clear message
- **WHEN** the client remains idle until the configured timeout is reached
- **THEN** the system signs the user out and redirects to the login screen
  showing a message that the session was closed due to inactivity

#### Scenario: Activity in one tab keeps every tab's session alive
- **WHEN** a user interacts with one open tab while another tab of the same
  session sits idle
- **THEN** the idle tab's countdown is reset by the other tab's activity and
  it does not time out independently

#### Scenario: Signing out in one tab signs out every tab
- **WHEN** the session is signed out (by idle timeout or manually) in one
  open tab
- **THEN** every other open tab of the same session is also signed out
