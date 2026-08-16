## MODIFIED Requirements

### Requirement: Admin can create, edit, and delete groups
The system SHALL allow an admin (and only an admin) to create a group
(providing a `name`, a unique `code`, its tutor, and an optional
`classroom`), edit a group (including its `name`, `code`, `classroom`, and
reassigning its tutor), and delete a group. A group's `name` and `code`
SHALL be required; its `code` SHALL be unique across all groups; its
`classroom` MAY be empty. The delete action SHALL be reachable directly
from the groups list (not only from an individual group's edit screen), and
SHALL require the admin to confirm the action before it is carried out.
Every rejected create, edit, or delete request SHALL surface a single,
human-readable message describing what went wrong — never a raw validation
object or structured error payload.

#### Scenario: Admin creates a group
- **WHEN** an admin submits a new group with a `name`, a unique `code`, an
  existing user as tutor, and optionally a `classroom`
- **THEN** the system creates the group

#### Scenario: Creating a group without a name or code is rejected
- **WHEN** an admin submits a new group missing its `name` or its `code`
- **THEN** the system rejects the creation with a clear, readable message

#### Scenario: Duplicate group code is rejected
- **WHEN** an admin creates or edits a group with a `code` that already
  belongs to another group
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Classroom is optional
- **WHEN** an admin creates or edits a group without a `classroom`
- **THEN** the system accepts the group with an empty `classroom`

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
- **WHEN** an admin submits invalid input (e.g. no tutor selected, or a
  missing name) when creating or editing a group
- **THEN** the system rejects the request with a single plain-text message
  describing the problem, and the admin form displays that same plain-text
  message rather than an object or empty error

## ADDED Requirements

### Requirement: Group management screen uses the shared data-management pattern
The groups admin screen SHALL present groups in a searchable data table
following the shared data-management pattern: a keyword search box pinned
at the top that filters rows live as the admin types (client-side), a
header row per column, hairline row separators, and an alternating row tint
derived from the accent token (re-theming with the user's accent, never a
hardcoded stripe). Creating and editing a group SHALL happen in a modal
dialog overlaid on the same list — never a navigation to a separate page —
with a clear cancel / X that closes without saving. Deleting a group SHALL
be confirmed via an in-app confirmation dialog built from the design system
(NOT a native browser `confirm` popup).

#### Scenario: Live keyword search filters the list
- **WHEN** an admin types a keyword into the search box above the groups
  table
- **THEN** the table filters to the matching rows (e.g. by name, code, or
  tutor) as they type, without a page reload

#### Scenario: Creating a group happens in a modal over the list
- **WHEN** an admin starts creating a new group
- **THEN** a modal dialog opens over the list (no navigation to another
  page), and cancelling or closing it via cancel / X / Escape / backdrop
  discards the entry without saving

#### Scenario: Editing a group happens in a modal over the list
- **WHEN** an admin edits an existing group from the list
- **THEN** a modal dialog opens pre-filled with that group's values
  (name, code, classroom, tutor, observers), over the same list

#### Scenario: Deletion is confirmed via an in-app dialog
- **WHEN** an admin deletes a group from the list
- **THEN** an in-app design-system confirmation dialog is shown (not a
  browser popup), and the deletion proceeds only if the admin confirms
