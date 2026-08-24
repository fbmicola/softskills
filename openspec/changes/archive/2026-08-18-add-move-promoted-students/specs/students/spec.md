## MODIFIED Requirements

### Requirement: A student belongs to exactly one group
The system SHALL store each student as a row in a `students` table with a
required `group_id` foreign key referencing `groups`. Every student SHALL
belong to exactly one group at all times (the field SHALL NOT be nullable).
Deleting a group SHALL cascade-delete all of its students (and, by extension,
every piece of data those students own). A student's `group_id` is set at
creation and SHALL only change through the admin-only move operation (see "An
admin can move students to another group"); no other operation changes it.

#### Scenario: A student cannot be created without a group
- **WHEN** an attempt is made to create a student without a valid `group_id`
- **THEN** the system rejects the creation

#### Scenario: Deleting a group deletes its students
- **WHEN** an admin deletes a group that has one or more students
- **THEN** the system deletes the group and all of its student rows (including
  their photos and any data those students own), leaving no orphaned rows

## ADDED Requirements

### Requirement: An admin can move students to another group
The system SHALL provide an admin-only, transactional operation that moves one
or more students from an origin group to a destination group by
`POST /api/groups/[id]/students/move` with body `{ studentIds: string[],
destinationGroupId: string }`, restricted to admin sessions
(`requireAdmin`) — the group's own tutor SHALL NOT be able to perform this
operation. The system SHALL reject the request if `studentIds` is empty, if
any `studentId` does not belong to the origin group `[id]`, if the destination
group does not exist, or if the destination group is the same as the origin
group. The move SHALL be all-or-nothing: either every listed student is moved
and cleaned up, or none are, with no partial state left behind.

For each moved student, the system SHALL, within the same transaction:
- change the student's `group_id` to the destination group;
- delete the student's `grades` rows (they reference the origin group's
  competencies, which do not apply at the destination);
- delete the student's `snapshot_grades` rows that belong to a snapshot of the
  origin group (that history is tied to the origin group and does not carry
  over); snapshot data tied to any other group SHALL be left untouched;
- set the student's `promotes` flag to `false`.

#### Scenario: Admin moves a set of students to another group
- **WHEN** an admin submits a `studentIds` list (all belonging to the origin
  group) and a `destinationGroupId` for an existing, different group
- **THEN** the system moves every listed student to the destination group,
  clears their grades, clears their origin-group snapshot rows, and resets
  their `promotes` flag to `false`, in a single transaction

#### Scenario: A non-admin cannot move students
- **WHEN** a session that is not admin (including the origin or destination
  group's own tutor) attempts to move students
- **THEN** the system denies the request and moves nothing

#### Scenario: A student outside the origin group is rejected
- **WHEN** the `studentIds` list includes a student that does not belong to
  the origin group `[id]`
- **THEN** the system rejects the whole request and moves no student

#### Scenario: A missing or identical destination group is rejected
- **WHEN** `destinationGroupId` does not reference an existing group, or is
  the same as the origin group `[id]`
- **THEN** the system rejects the request and moves no student

#### Scenario: An empty student list is rejected
- **WHEN** `studentIds` is an empty array
- **THEN** the system rejects the request without contacting the database for
  a move

#### Scenario: A move is all-or-nothing
- **WHEN** any part of the move fails partway through (e.g. a validation
  failure discovered inside the transaction)
- **THEN** no student is moved, no grade is deleted, and no snapshot row is
  deleted — the transaction rolls back entirely

### Requirement: The Alumnes tab offers an admin-only bulk move of promoted students
The group's Alumnes tab SHALL show, only to an admin session, a control
"Moure l'alumnat que promociona a…" with a dropdown of destination groups (every
other group in the system). The control SHALL be disabled with an inline
message when the current group has no student with `promotes = true`. Choosing
a destination and confirming SHALL open an in-app confirmation dialog (never a
native browser `confirm` popup) that states: (1) the moved students' grades
will be reset, (2) their snapshot history in this group will be lost, and (3)
they will be merged with the destination group's existing students. Confirming
SHALL move every student currently marked `promotes = true` in this group to
the chosen destination via the move operation, then refresh the list.

#### Scenario: Non-admin never sees the control
- **WHEN** a tutor or observer (not admin) views the Alumnes tab
- **THEN** the "Moure l'alumnat que promociona a…" control is not shown

#### Scenario: Control is disabled with no promoted students
- **WHEN** an admin views the Alumnes tab of a group with no student marked
  `promotes = true`
- **THEN** the control is disabled and shows a message indicating there are no
  promoted students to move

#### Scenario: Confirmation names the consequences before moving
- **WHEN** an admin picks a destination group and triggers the move
- **THEN** an in-app confirmation dialog is shown listing the grade reset, the
  loss of this group's snapshot history for those students, and that they will
  be merged with the destination group's existing students, before anything is
  moved

#### Scenario: Confirming moves all currently promoted students
- **WHEN** an admin confirms the move for a chosen destination group
- **THEN** every student currently marked `promotes = true` in this group is
  moved to the destination group, and the Alumnes tab refreshes to reflect the
  smaller list
