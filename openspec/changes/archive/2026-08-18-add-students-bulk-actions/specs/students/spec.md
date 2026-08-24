## ADDED Requirements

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
