## ADDED Requirements

### Requirement: User has an optional teacher code
The system SHALL support an optional `codi_docent` on each user: a nullable
text value that, when present, MUST be unique across all users. Multiple
users MAY have no `codi_docent`. An admin MAY set, change, or clear a
user's `codi_docent` when creating or editing the user. A rejected save due
to a duplicate `codi_docent` SHALL surface a clear, human-readable message,
never a raw error object.

#### Scenario: Admin sets a teacher code on a user
- **WHEN** an admin creates or edits a user and provides a `codi_docent`
  that no other user has
- **THEN** the system stores that `codi_docent` on the user

#### Scenario: Duplicate teacher code is rejected
- **WHEN** an admin sets a user's `codi_docent` to a value that already
  belongs to another user
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Multiple users without a teacher code are allowed
- **WHEN** two or more users are saved with no `codi_docent`
- **THEN** the system accepts them; the uniqueness rule applies only to
  non-null values

#### Scenario: Admin clears a user's teacher code
- **WHEN** an admin edits a user and removes its `codi_docent`
- **THEN** the system stores a null `codi_docent` for that user

### Requirement: User management screen uses the shared data-management pattern
The users admin screen SHALL present users in a searchable data table
following the shared data-management pattern: a keyword search box pinned
at the top that filters rows live as the admin types (client-side), a
header row per column, hairline row separators, and an alternating row tint
derived from the accent token (re-theming with the user's accent, never a
hardcoded stripe). Creating and editing a user SHALL happen in a modal
dialog overlaid on the same list — never a navigation to a separate page —
with a clear cancel / X that closes without saving. Deleting a user SHALL be
confirmed via an in-app confirmation dialog built from the design system
(NOT a native browser `confirm` popup); when a deletion is blocked, the
reason SHALL be shown in-app.

#### Scenario: Live keyword search filters the list
- **WHEN** an admin types a keyword into the search box above the users
  table
- **THEN** the table filters to the matching rows as they type, without a
  page reload

#### Scenario: Creating a user happens in a modal over the list
- **WHEN** an admin starts creating a new user
- **THEN** a modal dialog opens over the list (no navigation to another
  page), and cancelling or closing it via cancel / X / Escape / backdrop
  discards the entry without saving

#### Scenario: Editing a user happens in a modal over the list
- **WHEN** an admin edits an existing user from the list
- **THEN** a modal dialog opens pre-filled with that user's values, over the
  same list

#### Scenario: Deletion is confirmed via an in-app dialog
- **WHEN** an admin deletes a user from the list
- **THEN** an in-app design-system confirmation dialog is shown (not a
  browser popup), and the deletion proceeds only if the admin confirms

#### Scenario: A blocked deletion shows the reason in-app
- **WHEN** an admin confirms deleting a user who is the tutor of a group
- **THEN** the system blocks the deletion and shows the reason (that the
  user is a group's tutor and must be reassigned first) in-app, as readable
  text rather than a raw error object
