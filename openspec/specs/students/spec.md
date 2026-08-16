# students Specification

## Purpose

Models the students (alumnes) inside a group — the people the product exists to
assess. Defines their data (personal fields plus an optional in-database photo),
scopes them to exactly one group with cascade deletion, governs read/write
access by the existing per-group roles, validates photo uploads, and specifies
the in-group management screen built on the shared data-management pattern.

## Requirements

### Requirement: A student belongs to exactly one group
The system SHALL store each student as a row in a `students` table with a
required `group_id` foreign key referencing `groups`. Every student SHALL
belong to exactly one group at all times (the field SHALL NOT be nullable).
Deleting a group SHALL cascade-delete all of its students (and, by extension,
every piece of data those students own). A student's `group_id` is set at
creation and is not changed by this capability (students are not moved between
groups here).

#### Scenario: A student cannot be created without a group
- **WHEN** an attempt is made to create a student without a valid `group_id`
- **THEN** the system rejects the creation

#### Scenario: Deleting a group deletes its students
- **WHEN** an admin deletes a group that has one or more students
- **THEN** the system deletes the group and all of its student rows (including
  their photos and any data those students own), leaving no orphaned rows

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

### Requirement: Optional student photo stored in the database
The system SHALL support an optional photo per student, stored in the database
as binary data (`bytea`) together with its image type. The photo is optional: a
student without a photo is valid. On upload the system SHALL validate the file
server-side and reject it with a clear Catalan message when invalid:
- the format MUST be JPEG or PNG, determined from the file's actual content
  (magic bytes), not the client-declared content type; and
- the size MUST NOT exceed 2 MB.
The photo bytes SHALL NOT be included in student list or detail responses (which
expose only whether a photo exists); the bytes SHALL be retrievable only through
a dedicated photo endpoint that returns them with the stored image type. A
writer SHALL be able to replace or remove a student's photo.

#### Scenario: A valid JPEG or PNG within the limit is stored
- **WHEN** a writer uploads a JPEG or PNG of 2 MB or less for a student
- **THEN** the system stores the image bytes and its type on that student

#### Scenario: A non-image or wrong format is rejected
- **WHEN** a writer uploads a file whose actual content is not JPEG or PNG
- **THEN** the system rejects the upload with a clear Catalan message and stores
  nothing, even if the declared content type claimed to be an image

#### Scenario: An oversized image is rejected
- **WHEN** a writer uploads an image larger than 2 MB
- **THEN** the system rejects the upload with a clear Catalan message and stores
  nothing

#### Scenario: A student with no photo is valid
- **WHEN** a writer creates or saves a student without uploading a photo
- **THEN** the system stores the student with no photo, and its list/detail
  data reports that no photo exists

#### Scenario: The photo bytes are served only from the photo endpoint
- **WHEN** a reader requests a student's list or detail data
- **THEN** the response indicates whether a photo exists but does not contain
  the image bytes; the bytes are returned only by the dedicated photo endpoint
  with the stored image type

#### Scenario: A writer removes a student's photo
- **WHEN** a writer removes the photo of a student who has one
- **THEN** the system clears the stored photo and the student reports no photo

### Requirement: Reading a group's students requires group-read access
The system SHALL allow reading a group's students only to a session that has
read access to that group — the admin, the group's tutor, or one of its
observers (`requireGroupRead`). Any other session SHALL be denied. Access SHALL
be enforced server-side on every read, keyed by the group the students belong
to.

#### Scenario: Admin, tutor, or observer can read a group's students
- **WHEN** the admin, the group's tutor, or an observer of the group requests
  that group's students
- **THEN** the system returns the group's students

#### Scenario: A user with no role on the group cannot read its students
- **WHEN** a session that is neither admin nor tutor nor observer of the group
  requests that group's students
- **THEN** the system denies the request

### Requirement: Creating, editing, and deleting students requires group-write access
The system SHALL allow creating, editing, or deleting a group's students only to
a session that has write access to that group — the admin or the group's tutor
(`requireGroupWrite`). Observers SHALL be read-only and SHALL be denied any
create, edit, or delete. Access SHALL be enforced server-side on every write.

#### Scenario: Admin or tutor can create, edit, and delete students
- **WHEN** the admin or the group's tutor creates, edits, or deletes a student
  in that group
- **THEN** the system performs the operation

#### Scenario: An observer cannot modify students
- **WHEN** an observer of the group attempts to create, edit, or delete a
  student in that group
- **THEN** the system denies the request

### Requirement: Students are isolated to their group
The system SHALL scope every per-student operation by both the group and the
student, so a student cannot be read or modified through a group they do not
belong to. A request that references a student that does not belong to the
group in the request SHALL be treated as not found.

#### Scenario: Accessing a student through the wrong group is not found
- **WHEN** a session references a student id under a group that is not that
  student's group
- **THEN** the system responds as if the student does not exist (not found),
  without exposing or modifying the student

### Requirement: Deleting a student is a hard delete confirmed in-app
The system SHALL delete a student permanently (hard delete) and, in the same
operation, remove all data owned by that student (today the photo; future
grades and snapshots via cascade). There SHALL be no soft delete and no
anonymized remnant. The delete action SHALL be reachable directly from the
students list and SHALL require an in-app design-system confirmation dialog
(NOT a native browser `confirm` popup) before it is carried out.

#### Scenario: Deleting a student removes the student and all its data
- **WHEN** a writer confirms deleting a student
- **THEN** the system permanently removes the student row and everything it owns
  (its photo now, its grades/snapshots once those exist), leaving no orphaned or
  anonymized rows

#### Scenario: Deletion is confirmed via an in-app dialog
- **WHEN** a writer deletes a student from the list
- **THEN** an in-app design-system confirmation dialog is shown (not a browser
  popup), and the deletion proceeds only if the writer confirms

### Requirement: Student management screen uses the shared data-management pattern
The students list SHALL be presented within a group's page using the shared
data-management pattern: a keyword search box pinned at the top that filters
rows live as the user types (client-side), a header row per column, hairline row
separators, and an alternating row tint derived from the accent token. On narrow
(mobile) viewports the table SHALL collapse into a stacked card/list layout —
one card per student, each column shown as a label + value pair with the row
action icon buttons — instead of requiring horizontal scroll, while at `md` and
up it renders the normal table. Creating and editing a student SHALL happen in a
modal dialog overlaid on the same list (the form carrying the student fields and
the photo upload) — never a navigation to a separate page — with a clear
cancel / X that closes without saving. Row actions SHALL be icon buttons using
the same icon set as the sidebar — never text labels — each with an accessible
label (`aria-label` / tooltip); the delete action SHALL use the danger colour.
Write affordances (create / edit / delete) SHALL be shown only to a session with
group-write access; observers see a read-only list.

#### Scenario: Live keyword search filters the students list
- **WHEN** a user types a keyword into the search box above the students list
- **THEN** the list filters to the matching students as they type, without a
  page reload

#### Scenario: Creating a student happens in a modal over the list
- **WHEN** a writer starts creating a new student
- **THEN** a modal dialog opens over the list with the student fields and the
  photo upload (no navigation to another page), and cancelling or closing it via
  cancel / X / Escape / backdrop discards the entry without saving

#### Scenario: The list collapses into cards on a narrow viewport
- **WHEN** a user views the students list on a narrow (mobile-width) screen
- **THEN** the list renders as a stacked card/list layout — one card per
  student, each column as a label + value pair with the row actions as icon
  buttons — without requiring horizontal scroll

#### Scenario: Row actions are icon buttons with accessible labels
- **WHEN** a writer views a student row
- **THEN** the edit and delete actions are icon buttons (no text labels), each
  with an `aria-label` / tooltip, and the delete action uses the danger colour

#### Scenario: An observer sees a read-only students list
- **WHEN** an observer of the group views its students list
- **THEN** the students are shown but no create, edit, or delete affordances are
  offered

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
