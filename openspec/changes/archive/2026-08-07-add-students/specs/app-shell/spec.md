## ADDED Requirements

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
