## ADDED Requirements

### Requirement: Persistent authenticated app shell
The system SHALL render every authenticated screen inside one persistent
layout consisting of a left sidebar and a central content panel that renders
the currently selected screen. New screens SHALL be added by plugging content
into this shell, not by recreating page chrome.

#### Scenario: An authenticated screen renders inside the shell
- **WHEN** an authenticated user (admin or tutor) navigates to any
  authenticated screen
- **THEN** the sidebar and content panel render around that screen's content
  without that screen defining its own page chrome

### Requirement: Collapsible sidebar with persisted state
The sidebar SHALL be collapsible via an icon toggle. Expanded, it SHALL show
icon plus label per item; collapsed, it SHALL show icons only. The
collapsed/expanded state SHALL persist per tutor across sessions.

#### Scenario: Toggling the sidebar changes its display mode
- **WHEN** a user clicks the sidebar's collapse/expand toggle
- **THEN** the sidebar switches between showing icon+label (expanded) and
  icon-only (collapsed)

#### Scenario: Sidebar state persists across sessions
- **WHEN** a tutor collapses (or expands) the sidebar and later starts a new
  session
- **THEN** the sidebar renders in the same collapsed/expanded state they last
  left it in

### Requirement: Sidebar bottom section shows identity and account actions
The sidebar's bottom-left area SHALL display the signed-in user's profile
photo and name, a settings entry, and a log-out action.

#### Scenario: Sidebar bottom section is present for any authenticated user
- **WHEN** an authenticated user views any authenticated screen
- **THEN** the sidebar's bottom-left area shows their profile photo and name,
  a settings entry, and a log-out action

### Requirement: Sidebar options are role-aware
The set of navigation options shown in the sidebar SHALL depend on the
signed-in user's role (`admin` vs `tutor`), derived from the server-verified
session, not from client state.

#### Scenario: An admin sees admin-specific sidebar options
- **WHEN** a user with role `admin` views the shell
- **THEN** the sidebar shows the navigation options designated for the admin
  role

#### Scenario: A tutor sees tutor-specific sidebar options
- **WHEN** a user with role `tutor` views the shell
- **THEN** the sidebar shows the navigation options designated for the tutor
  role, and does not show admin-only options
