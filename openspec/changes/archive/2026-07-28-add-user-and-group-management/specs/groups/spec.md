## ADDED Requirements

### Requirement: Admin can create, edit, and delete groups
The system SHALL allow an admin (and only an admin) to create a group
(specifying its tutor), edit a group (including reassigning its tutor),
and delete a group. The delete action SHALL be reachable directly from the
groups list (not only from an individual group's edit screen), and SHALL
require the admin to confirm the action before it is carried out. Every
rejected create, edit, or delete request SHALL surface a single,
human-readable message describing what went wrong — never a raw
validation object or structured error payload.

#### Scenario: Admin creates a group with a tutor
- **WHEN** an admin submits a new group specifying an existing user as
  `tutor_id`
- **THEN** the system creates the group

#### Scenario: Admin reassigns a group's tutor
- **WHEN** an admin updates an existing group's `tutor_id` to a different
  existing user
- **THEN** the system updates the group's tutor to the new user

#### Scenario: Non-admin cannot create, edit, or delete a group
- **WHEN** a non-admin session attempts to create, edit, or delete a group
- **THEN** the system denies the request

#### Scenario: Deleting a group from the list requires confirmation
- **WHEN** an admin clicks delete on a group directly from the groups list
- **THEN** the system asks for confirmation before deleting, and only
  proceeds if the admin confirms

#### Scenario: A validation failure never renders as a raw object
- **WHEN** an admin submits invalid input (e.g. no tutor selected) when
  creating or editing a group
- **THEN** the system rejects the request with a single plain-text message
  describing the problem, and the admin form displays that same plain-text
  message rather than an object or empty error

### Requirement: Admin adds and removes a group's observers
The system SHALL allow an admin to add a user as an observer of a group and
to remove an existing observer, subject to the tutor/observer exclusivity
rule below.

#### Scenario: Admin adds an observer to a group
- **WHEN** an admin adds a user (who is not that group's tutor) as an
  observer of the group
- **THEN** the system creates the `group_observers` row

#### Scenario: Admin removes an observer from a group
- **WHEN** an admin removes an existing observer from a group
- **THEN** the system deletes that `group_observers` row

### Requirement: A user cannot be both tutor and observer of the same group
The system SHALL reject adding a group's tutor as an observer of that same
group. When a group's tutor is reassigned, the system SHALL remove any
pre-existing `group_observers` row for the new tutor on that same group,
so no user ends up recorded as both tutor and observer of one group.

#### Scenario: Adding the group's own tutor as an observer is rejected
- **WHEN** an admin attempts to add a group's current tutor as an observer
  of that same group
- **THEN** the system rejects the request with a clear, readable message,
  not a raw error object

#### Scenario: Reassigning a tutor clears their prior observer role on that group
- **WHEN** an admin sets a group's tutor to a user who was already an
  observer of that same group
- **THEN** the system removes that user's `group_observers` row for the
  group as part of the reassignment

### Requirement: Deleting a group cascades its observer rows
The system SHALL delete a group's `group_observers` rows when the group
itself is deleted.

#### Scenario: Deleting a group removes its observer rows
- **WHEN** an admin deletes a group that has one or more observers
- **THEN** the system deletes the group and all of its `group_observers`
  rows, without affecting the observers' `users` rows
