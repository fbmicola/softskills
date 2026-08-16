# competencies Specification

## Purpose

Defines the competencies (capacitats clau) the product assesses students
against: a reusable, admin-managed catalog, and each group's weighted assignment
of catalog competencies. Holds the core weighting invariant — a group's weights
sum to exactly 100% — and the atomic, whole-set editing that makes it workable,
plus the per-group authorization and the management surfaces. Grades and the
final score build on this in a later capability.

## Requirements

### Requirement: Competency catalog with a unique name
The system SHALL store competencies (capacitats clau) in a reusable catalog,
each with a required `name` and an optional `description`. The `name` SHALL be
unique across the catalog. A competency in the catalog MAY be assigned to any
number of groups. Every rejected create or edit SHALL surface a single,
human-readable Catalan message — never a raw validation object.

#### Scenario: A competency is created with a unique name
- **WHEN** an admin creates a competency with a name not already in the catalog
- **THEN** the system stores the competency (with its optional description)

#### Scenario: A duplicate competency name is rejected
- **WHEN** an admin creates or renames a competency to a name that already
  exists in the catalog
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: A competency without a name is rejected
- **WHEN** an admin submits a competency with an empty name
- **THEN** the system rejects the save with a clear, readable message

### Requirement: Only admins manage the competency catalog
The system SHALL allow creating, editing, and deleting catalog competencies to
admins only (`requireAdmin`). Non-admin sessions SHALL be denied. There SHALL be
no non-admin path to modify the catalog.

#### Scenario: An admin manages the catalog
- **WHEN** an admin creates, edits, or deletes a catalog competency
- **THEN** the system performs the operation

#### Scenario: A non-admin cannot manage the catalog
- **WHEN** a non-admin session attempts to create, edit, or delete a catalog
  competency
- **THEN** the system denies the request

### Requirement: Deleting an assigned catalog competency is blocked
The system SHALL reject deleting a catalog competency that is currently assigned
to one or more groups; the competency SHALL first be removed from those groups.
When the deletion is blocked, the system SHALL surface a clear, human-readable
Catalan message explaining that the competency is assigned to groups and must be
removed from them first, rather than a raw error. A competency assigned to no
group SHALL be deletable.

#### Scenario: Deleting a competency assigned to a group is blocked
- **WHEN** an admin attempts to delete a catalog competency that is assigned to
  at least one group
- **THEN** the system rejects the deletion and shows the reason in-app

#### Scenario: Deleting an unassigned competency succeeds
- **WHEN** an admin deletes a catalog competency that is assigned to no group
- **THEN** the system deletes it from the catalog

### Requirement: A group's competencies carry per-group weights
The system SHALL let a group be assigned catalog competencies, each with an
integer `weight` between 1 and 100 (whole percent), stored per group. A
competency SHALL appear at most once in a given group. Reading a group's
competencies (with their weights) SHALL require read access to that group
(`requireGroupRead`); assigning, removing, or re-weighting them SHALL require
write access (`requireGroupWrite`) — the admin or the group's tutor. Observers
SHALL be read-only.

#### Scenario: A tutor or admin reads a group's competencies and weights
- **WHEN** the admin, the group's tutor, or an observer requests a group's
  competencies
- **THEN** the system returns the assigned competencies with their weights

#### Scenario: An observer cannot change a group's competencies
- **WHEN** an observer of the group attempts to change its competencies or
  weights
- **THEN** the system denies the request

#### Scenario: A user with no role on the group is denied
- **WHEN** a session that is neither admin nor tutor nor observer of the group
  requests or changes its competencies
- **THEN** the system denies the request

### Requirement: A group's competency weights sum to exactly 100%
The system SHALL enforce that a group's assigned competency weights sum to
exactly 100%. A group with no assigned competencies is valid (the sum is 0). A
group with one or more assigned competencies MUST have weights summing to
exactly 100; the system SHALL reject any save that would leave a non-empty set
not summing to 100, with a clear Catalan message. Each weight MUST be an integer
between 1 and 100, and a competency MUST NOT appear twice in the same group.

#### Scenario: A set summing to 100 is accepted
- **WHEN** a writer saves a group's competencies whose weights sum to exactly
  100
- **THEN** the system stores the assignment

#### Scenario: An empty set is accepted
- **WHEN** a writer saves a group with no assigned competencies
- **THEN** the system accepts it (a group without competencies is valid)

#### Scenario: A set not summing to 100 is rejected
- **WHEN** a writer saves a non-empty set whose weights sum to anything other
  than 100
- **THEN** the system rejects the save with a clear Catalan message and leaves
  the group's existing assignment unchanged

#### Scenario: An out-of-range or duplicate weight is rejected
- **WHEN** a writer submits a weight outside 1–100, or the same competency more
  than once in the group
- **THEN** the system rejects the save with a clear Catalan message

### Requirement: A group's competencies are edited and saved as one atomic set
The system SHALL edit and persist a group's competencies as a single whole set
in one atomic operation — the writer submits the complete desired set (every
competency and its weight), and the system validates the total once and writes
the entire set transactionally, so adding, removing, and re-weighting happen
together. The system SHALL NOT expose per-competency add/remove/re-weight writes
that could leave the group transiently not summing to 100. If the submitted set
is invalid, the group's previously stored assignment SHALL remain unchanged.
Persisting the set SHALL **preserve the grades of the competencies that remain**
in the group: a competency present both before and after the save keeps its
grades (re-weighting alone SHALL NOT delete any grade). Only the grades of a
competency that is **removed** from the set SHALL be deleted.

#### Scenario: Adding a competency to a balanced group is done in one save
- **WHEN** a group already has competencies summing to 100 and a writer adds
  another competency and re-distributes the weights so the new set still sums to
  100, saving the whole set at once
- **THEN** the system replaces the group's assignment with the new set

#### Scenario: An invalid submitted set does not partially apply
- **WHEN** a writer submits a set that fails validation (e.g. sum ≠ 100)
- **THEN** the system applies none of it and the group's prior assignment is
  preserved

#### Scenario: Removing a competency happens by submitting a new balanced set
- **WHEN** a writer removes a competency by submitting a new set that omits it
  and whose remaining weights sum to 100
- **THEN** the system stores the new set without the removed competency

#### Scenario: Re-weighting preserves all grades
- **WHEN** a writer changes only the weights of a group's competencies (adding
  and removing none) and saves the set
- **THEN** the group's grades are all preserved — no grade is deleted

#### Scenario: Removing a competency deletes only its grades
- **WHEN** a writer saves a set that omits one competency but keeps the others
- **THEN** the removed competency's grades are deleted and every remaining
  competency keeps its grades

#### Scenario: Adding a competency preserves existing grades
- **WHEN** a writer adds a competency to the set and saves
- **THEN** the grades of the competencies that were already present are preserved

### Requirement: Competency management uses the shared data-management pattern
The catalog admin screen SHALL present competencies using the shared
data-management pattern (keyword search, header row, accent zebra, mobile card
layout, create/edit in a modal `EditDialog`, delete via `ConfirmDialog`, icon
row actions with accessible labels, required fields marked, plain-Catalan
errors); a blocked delete SHALL show its reason in the dialog. Within a group's
page, a competencies section SHALL let a writer view and edit the group's
competencies and weights with a live indicator of the current weight sum against
100%, and SHALL prevent saving until a non-empty set sums to 100; it SHALL be
read-only for observers. Both surfaces SHALL follow the design system.

#### Scenario: The catalog screen follows the shared pattern
- **WHEN** an admin opens the competency catalog screen
- **THEN** competencies are shown in the shared searchable table with modal
  create/edit, confirm-dialog delete, and icon row actions

#### Scenario: A blocked catalog delete shows the reason in-app
- **WHEN** an admin confirms deleting a competency that is assigned to a group
- **THEN** the confirmation surface shows the readable reason and the competency
  is not deleted

#### Scenario: The group weights section shows a live sum and gates saving
- **WHEN** a writer edits a group's competencies so the weights do not sum to
  100
- **THEN** the section shows the current sum against 100% and does not allow
  saving until the set sums to 100 (or is empty)

#### Scenario: The group weights section is read-only for observers
- **WHEN** an observer views a group's competencies section
- **THEN** the competencies and weights are shown without any add, remove,
  re-weight, or save affordances

### Requirement: Editing weights when grades exist warns before applying
The system SHALL warn the writer before applying a change to a group's competency
weights when that group already has grades, stating that it will change the whole
group's final scores, and SHALL apply the change only if the writer confirms.
When the group has no grades, no warning is required. The warning is an in-app
design-system confirmation (not a native browser popup), and the underlying
atomic set-save is otherwise unchanged.

#### Scenario: Saving weights with existing grades warns first
- **WHEN** a writer saves a change to a group's weights and the group already has
  grades
- **THEN** the system warns that this changes the whole group's final scores and
  applies the change only after the writer confirms

#### Scenario: Saving weights with no grades does not warn
- **WHEN** a writer saves a group's weights and the group has no grades
- **THEN** the change is applied without a final-scores warning
