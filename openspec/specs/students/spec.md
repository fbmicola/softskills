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
creation and SHALL only change through the admin-only move operation (see "An
admin can move students to another group"); no other operation changes it.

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

### Requirement: The Alumnes tab offers bulk actions on a free selection
The students list SHALL support selecting an arbitrary set of students (via
the shared `DataTable` selection support) and, once at least one student is
selected, SHALL show a bulk-actions bar ("Amb l'alumnat seleccionat…") stating
how many students are selected. The bar SHALL offer "Moure a un altre grup",
shown only to an admin session, and "Esborrar", shown to any session with
group-write access on this group. Both actions SHALL require an in-app
confirmation dialog (never a native browser `confirm` popup) before taking
effect, and SHALL clear the selection and refresh the list after succeeding.

#### Scenario: Bulk-actions bar appears once a student is selected
- **WHEN** a user selects one or more students in the list
- **THEN** the "Amb l'alumnat seleccionat…" bar appears showing the count of
  selected students

#### Scenario: Only an admin sees the bulk move action
- **WHEN** a group-writer who is not admin (the group's tutor) selects
  students
- **THEN** the bulk-actions bar shows "Esborrar" but not "Moure a un altre
  grup"

#### Scenario: An observer sees no bulk-actions bar
- **WHEN** an observer of the group views the students list
- **THEN** no selection checkboxes or bulk-actions bar are shown, consistent
  with the list being read-only for observers

### Requirement: Bulk move reuses the existing move operation
Selecting "Moure a un altre grup" from the bulk-actions bar SHALL open a
destination-group picker and an in-app confirmation dialog stating the same
consequences as the single-group promoted-students move (grades reset,
snapshot history lost in this group, merge with the destination group's
existing students). Confirming SHALL submit the selected students' ids and
the chosen destination to the existing move operation
(`POST /api/groups/[id]/students/move`) unchanged — no new move endpoint or
authorization is introduced by this capability.

#### Scenario: Confirming a bulk move moves exactly the selected students
- **WHEN** an admin selects a destination group and confirms the bulk move
- **THEN** exactly the currently selected students are moved to the chosen
  destination via the existing move operation, the selection is cleared, and
  the list refreshes

#### Scenario: A non-admin cannot trigger a bulk move
- **WHEN** a session that is not admin attempts to call the move operation
  with a free-selected set of students
- **THEN** the request is denied, exactly as for the existing move operation

### Requirement: An admin-or-tutor can bulk-delete selected students
The system SHALL provide a transactional, group-write-restricted operation
that hard-deletes a set of students by
`POST /api/groups/[id]/students/bulk-delete` with body
`{ studentIds: string[] }`, guarded by `requireGroupWrite` on the group
`[id]`. The system SHALL reject the request if any `studentId` does not
belong to group `[id]`, leaving no student deleted in that case. On success,
every listed student and everything they own (photo, grades, snapshot data)
SHALL be permanently removed, with no orphaned or anonymized rows, consistent
with the existing single-student hard delete. The bulk-actions bar's
"Esborrar" action SHALL require an in-app confirmation dialog before calling
this endpoint, and that dialog SHALL explicitly state the exact number of
students about to be deleted — since selection persists across search-filter
changes, some selected students may not currently be visible under the active
filter, and the count is the safety net against deleting more than what is
on screen.

#### Scenario: Bulk delete removes every selected student and their data
- **WHEN** a group-writer confirms bulk-deleting a set of selected students
  that all belong to group `[id]`
- **THEN** the system permanently removes every listed student and all data
  they own, leaving no orphaned or anonymized rows

#### Scenario: A student outside the group blocks the whole bulk delete
- **WHEN** the `studentIds` list in a bulk-delete request includes a student
  that does not belong to group `[id]`
- **THEN** the system rejects the whole request and deletes no student

#### Scenario: An observer or a tutor of a different group cannot bulk-delete
- **WHEN** a session without group-write access on group `[id]` calls the
  bulk-delete endpoint
- **THEN** the system denies the request and deletes nothing

#### Scenario: Bulk delete is confirmed via an in-app dialog
- **WHEN** a group-writer selects "Esborrar" from the bulk-actions bar
- **THEN** an in-app design-system confirmation dialog is shown (not a
  browser popup), and the deletion proceeds only if the writer confirms

#### Scenario: The confirmation states the exact number to be deleted
- **WHEN** a group-writer selects "Esborrar" while some selected students are
  hidden by the active search filter
- **THEN** the confirmation dialog states the total number of students about
  to be deleted, including the ones currently hidden by the filter
