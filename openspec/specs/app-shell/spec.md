# app-shell Specification

## Purpose

Defines the single persistent layout that wraps every authenticated screen — a
left sidebar (collapsible on desktop, a drawer on mobile) plus a central content
panel — so every current and future section plugs into one shared chrome rather
than recreating its own. Covers the sidebar's structure, permission-aware
navigation, per-user persisted collapse state, account section, and responsive
behavior from phone width up to desktop.

## Requirements

### Requirement: Persistent authenticated app shell
The system SHALL render every authenticated screen inside one persistent
layout consisting of a left sidebar and a central content panel that renders
the currently selected screen. New screens SHALL be added by plugging content
into this shell, not by recreating page chrome.

#### Scenario: An authenticated screen renders inside the shell
- **WHEN** an authenticated user navigates to any authenticated screen
- **THEN** the sidebar and content panel render around that screen's content
  without that screen defining its own page chrome

### Requirement: Collapsible sidebar with persisted state
On desktop-width viewports the sidebar SHALL be collapsible via an icon
toggle. Expanded, it SHALL show icon plus label per item; collapsed, it SHALL
show icons only. The collapsed/expanded state SHALL persist per user across
sessions.

#### Scenario: Toggling the sidebar changes its display mode
- **WHEN** a user clicks the sidebar's collapse/expand toggle on a
  desktop-width viewport
- **THEN** the sidebar switches between showing icon+label (expanded) and
  icon-only (collapsed)

#### Scenario: Sidebar state persists across sessions
- **WHEN** a user collapses (or expands) the sidebar and later starts a new
  session
- **THEN** the sidebar renders in the same collapsed/expanded state they last
  left it in

### Requirement: Sidebar bottom section shows identity and account actions
The sidebar's bottom-left area SHALL display the signed-in user's profile
photo and name, a settings entry, and a log-out action. When the sidebar is
collapsed, the account-section rows (profile photo, settings, log out) SHALL
stay within the collapsed sidebar width and SHALL NOT overflow across the
divider — the profile avatar in particular SHALL remain fully inside the
collapsed width. In both the collapsed and expanded states the account section
SHALL render without visual overflow.

#### Scenario: Sidebar bottom section is present for any authenticated user
- **WHEN** an authenticated user views the shell
- **THEN** the sidebar's bottom-left area shows their profile photo and name,
  a settings entry, and a log-out action

#### Scenario: The account section fits within the collapsed width
- **WHEN** an authenticated user collapses the sidebar
- **THEN** the profile avatar and the account rows stay within the collapsed
  sidebar width, without the avatar overflowing across the divider

### Requirement: Sidebar options are permission-aware
The set of navigation options shown in the sidebar SHALL depend on the
signed-in user's `is_admin` flag, derived from the server-verified session,
not from client state. Admin users SHALL see the admin navigation options;
non-admin users SHALL NOT see admin-only options.

#### Scenario: An admin sees admin navigation options
- **WHEN** a user whose session `is_admin` is true views the shell
- **THEN** the sidebar shows the admin navigation options

#### Scenario: A non-admin does not see admin-only options
- **WHEN** a user whose session `is_admin` is false views the shell
- **THEN** the sidebar shows the non-admin navigation options and does not
  show admin-only options

### Requirement: Responsive app shell
The shell SHALL work from phone width up to desktop. On narrow (mobile)
viewports the sidebar SHALL be presented as a drawer that is hidden by
default and opened by a hamburger button, overlaying the content rather than
occupying fixed horizontal space, and dismissible (via a close control,
backdrop, or Escape). On wider (desktop) viewports the sidebar SHALL remain
the static, collapsible sidebar described above (no hamburger drawer).

#### Scenario: Sidebar is a drawer on a narrow viewport
- **WHEN** an authenticated user views the shell on a narrow (mobile-width)
  screen
- **THEN** the sidebar is hidden by default and a hamburger button is shown,
  and activating that button opens the sidebar as an overlay drawer that can
  be dismissed

#### Scenario: Sidebar is static on a wide viewport
- **WHEN** an authenticated user views the shell on a wide (desktop-width)
  screen
- **THEN** the sidebar is shown as a static, collapsible sidebar and no
  hamburger drawer is used

### Requirement: Sidebar lists the user's own groups
The sidebar SHALL show an "els meus grups" navigation entry to any authenticated
user who is the tutor or an observer of at least one group. The entry SHALL list
that user's accessible groups (tutor ∪ observer), and each listed group SHALL
link to that group's page. A user who neither tutors nor observes any group
SHALL NOT see the entry. The set of listed groups is derived server-side from
the user's own session, not from client state, so no group on which the user has
no role is shown.

#### Scenario: A tutor or observer sees their groups in the sidebar
- **WHEN** an authenticated user who is the tutor or observer of one or more
  groups views the shell
- **THEN** the sidebar shows an "els meus grups" entry listing those groups,
  each linking to its group page

#### Scenario: A user with no group roles does not see the entry
- **WHEN** an authenticated user who neither tutors nor observes any group views
  the shell
- **THEN** the sidebar does not show the "els meus grups" entry

#### Scenario: The entry links to the group page for student management
- **WHEN** a user opens a group from the "els meus grups" entry
- **THEN** the application navigates to that group's page, where the group's
  students can be managed according to the user's access
