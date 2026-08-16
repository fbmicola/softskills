## ADDED Requirements

### Requirement: A group writer can delete a snapshot, with confirmation
The system SHALL let a group writer (the admin or the group's tutor) delete a
snapshot from the group's history, gated by `requireGroupWrite`. Deleting
SHALL require an in-app confirmation that names the snapshot's date; the
snapshot SHALL be deleted only when the writer confirms — never on the bare
delete action. A snapshot that does not belong to the group in the request
SHALL be treated as not found. Deleting a snapshot SHALL remove its stored
grade rows, leaving no orphaned data. Observers SHALL NOT be able to delete a
snapshot.

#### Scenario: A writer deletes a snapshot after confirming
- **WHEN** a group writer confirms deleting a snapshot from the history
- **THEN** the system deletes the snapshot and it no longer appears in the
  group's snapshot history

#### Scenario: Declining the confirmation deletes nothing
- **WHEN** a group writer opens the delete confirmation for a snapshot but
  does not confirm
- **THEN** the system deletes nothing and the snapshot remains in the history

#### Scenario: An observer cannot delete a snapshot
- **WHEN** an observer of the group attempts to delete a snapshot
- **THEN** the system denies the request

#### Scenario: Deleting through the wrong group is not found
- **WHEN** a request targets a snapshot under a group that is not the
  snapshot's group
- **THEN** the system responds as if the snapshot does not exist (not found)

#### Scenario: Deleting a snapshot removes its stored grade rows
- **WHEN** a snapshot with stored grade rows is deleted
- **THEN** its stored grade rows are removed along with it, leaving no
  orphaned rows
