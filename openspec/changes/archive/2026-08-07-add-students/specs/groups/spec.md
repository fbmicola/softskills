## ADDED Requirements

### Requirement: A user can list the groups they can access
The system SHALL expose a server-side lookup returning the groups a given
authenticated user can access — those where the user is the tutor **or** an
observer — as a deduplicated set of group summaries, scoped to that user's own
session. This backs the user's own "els meus grups" navigation and SHALL NOT
require admin privileges; it returns only the requesting user's groups, never
groups on which they have no role. An admin who is also the tutor or observer of
a group SHALL see those groups through this lookup as well (independently of the
admin-only full groups list).

#### Scenario: The lookup returns the user's tutored and observed groups
- **WHEN** an authenticated user who is the tutor of some groups and an observer
  of others requests their accessible groups
- **THEN** the system returns each of those groups exactly once (a group where
  the user is both tutor and observer is not duplicated)

#### Scenario: Groups the user has no role on are excluded
- **WHEN** an authenticated user requests their accessible groups
- **THEN** the result excludes every group on which the user is neither tutor
  nor observer

#### Scenario: A user with no group roles gets an empty list
- **WHEN** an authenticated user who neither tutors nor observes any group
  requests their accessible groups
- **THEN** the system returns an empty list

### Requirement: Admins reach a group's students from group management
The groups admin screen SHALL provide, on each group row, an icon-button action
using the same icon set as the other row actions — with an accessible label
(`aria-label` / tooltip) — that navigates to that group's page, where the
group's students are managed. This gives admins a navigation entry point to a
group's students without a deep link (the "els meus grups" sidebar entry serves
tutors and observers). The action is navigation only; access to the group page
remains governed by the existing group-read authorization.

#### Scenario: Admin opens a group's students from the groups list
- **WHEN** an admin activates the "veure alumnes" action on a group row in the
  groups management screen
- **THEN** the application navigates to that group's page, where the group's
  students are shown and managed

