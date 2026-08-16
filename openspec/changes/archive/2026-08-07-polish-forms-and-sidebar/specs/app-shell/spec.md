## MODIFIED Requirements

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
