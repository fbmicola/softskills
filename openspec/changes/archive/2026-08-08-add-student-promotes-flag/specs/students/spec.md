## MODIFIED Requirements

### Requirement: Student personal fields
The system SHALL store, for each student: `first_name` and `last_name` (both
required), the optional fields `email`, `birth_date`, `locality`, and
`postal_address`, and a `promotes` boolean (whether the student promotes to the
next year) that defaults to `false`. A student MAY be saved with only a first and
last name; the optional fields MAY be empty and `promotes` defaults to `false`
when not provided. `email` SHALL NOT be required to be unique across students
(minors may share or lack an address). Every rejected create or edit SHALL
surface a single, human-readable Catalan message describing what went wrong —
never a raw validation object or structured error payload.

#### Scenario: A student is created with only the required fields
- **WHEN** a valid writer submits a new student with a first and last name and
  no optional fields
- **THEN** the system creates the student row with the optional fields empty and
  `promotes` set to `false`

#### Scenario: Missing a required name is rejected
- **WHEN** a writer submits a student missing its `first_name` or `last_name`
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Two students may share an email
- **WHEN** a writer creates two students in a group with the same `email`
- **THEN** the system accepts both; email is not subject to a uniqueness rule

#### Scenario: A validation failure never renders as a raw object
- **WHEN** a writer submits invalid input when creating or editing a student
- **THEN** the system rejects the request with a single plain-text Catalan
  message, and the form displays that same message rather than an object or
  empty error

## ADDED Requirements

### Requirement: A student's promotes flag is set by a group writer
The system SHALL let a group writer (the admin or the group's tutor) set a
student's `promotes` flag, and SHALL allow this to be changed on its own without
resubmitting the rest of the student — a per-row toggle from the students list.
Setting `promotes` SHALL require write access to the student's group
(`requireGroupWrite`); reading it SHALL require read access (`requireGroupRead`).
The operation SHALL be scoped by both group and student, so a student that does
not belong to the group in the request is treated as not found. Observers SHALL
see the flag but SHALL NOT be able to change it.

#### Scenario: A tutor toggles a student's promotes from the list
- **WHEN** the admin or the group's tutor toggles a student's promotes flag
- **THEN** the system persists the new value for that student without requiring
  the rest of the student's fields to be resubmitted

#### Scenario: An observer cannot change the promotes flag
- **WHEN** an observer of the group attempts to change a student's promotes flag
- **THEN** the system denies the request, and the students list shows the flag
  as read-only

#### Scenario: Toggling promotes through the wrong group is not found
- **WHEN** a writer targets a student's promotes under a group that is not that
  student's group
- **THEN** the system responds as if the student does not exist (not found)

### Requirement: The students list shows and toggles promotes per row
The students list (in the group's Alumnes tab) SHALL show each student's
`promotes` state and, for a group writer, SHALL let it be toggled directly per
row with an immediate save (no separate edit dialog required). The change SHALL
be reflected promptly; on a failed save the previous state SHALL be restored and
a plain-Catalan error shown. For observers the per-row control SHALL be
read-only.

#### Scenario: The list shows a per-row promotes control
- **WHEN** a user views the students list
- **THEN** each row shows the student's promotes state

#### Scenario: A writer toggles promotes with an immediate save
- **WHEN** a group writer toggles a row's promotes control
- **THEN** the change is saved immediately and reflected in the list; if the save
  fails, the previous state is restored and a plain-Catalan error is shown
