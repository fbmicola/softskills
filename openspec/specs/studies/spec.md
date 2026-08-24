# studies Specification

## Purpose

Models the catalog of estudis (courses of study, e.g. ESO, BAT, CFGM A) that
groups are classified against — the first slice of the academic-course
model. Each study records how many nivells (cursos) it spans, which bounds
the level a group assigned to it can hold. See the `groups` capability for
how a group's `study_id` + `level` are validated against this catalog.

## Requirements

### Requirement: Admin manages the studies catalog
The system SHALL allow an admin (and only an admin) to create, edit, and
delete entries in the studies catalog. Each study SHALL have a `name`
(required, unique across all studies) and a `num_courses` (required, an
integer of at least 1, representing the number of nivells the study spans,
e.g. ESO=4, BAT=2). Every rejected create, edit, or delete request SHALL
surface a single, human-readable Catalan message describing what went
wrong — never a raw validation object or structured error payload.

#### Scenario: Admin creates a study
- **WHEN** an admin submits a new study with a unique `name` and a
  `num_courses` of at least 1
- **THEN** the system creates the study

#### Scenario: Duplicate study name is rejected
- **WHEN** an admin creates or edits a study with a `name` that already
  belongs to another study
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: A study without a name or a valid num_courses is rejected
- **WHEN** an admin submits a study missing its `name`, or with a
  `num_courses` less than 1
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Admin edits a study
- **WHEN** an admin edits an existing study's `name` or `num_courses`
- **THEN** the system saves the change

#### Scenario: Non-admin cannot manage the studies catalog
- **WHEN** a session without the admin flag attempts to create, edit, or
  delete a study
- **THEN** the system denies the request

### Requirement: A study assigned to a group cannot be deleted
The system SHALL block deletion of a study that is currently assigned
(via `study_id`) to any group, and SHALL surface a clear, readable Catalan
message explaining that the study is in use rather than a raw database
error.

#### Scenario: Deleting an in-use study is rejected
- **WHEN** an admin attempts to delete a study that is assigned to at least
  one group
- **THEN** the system rejects the deletion with a clear, readable message
  and the study remains in the catalog

#### Scenario: Deleting an unused study succeeds
- **WHEN** an admin deletes a study that is not assigned to any group
- **THEN** the system removes it from the catalog
