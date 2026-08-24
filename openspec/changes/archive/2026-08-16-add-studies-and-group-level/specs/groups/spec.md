## MODIFIED Requirements

### Requirement: Admin can create, edit, and delete groups
The system SHALL allow an admin (and only an admin) to create a group
(providing a `name`, a unique `code`, its tutor, a study, a level, and an
optional `classroom`), edit a group (including its `name`, `code`,
`classroom`, its study, its level, and reassigning its tutor), and delete a
group. A group's `name` and `code` SHALL be required; its `name` SHALL be
unique across all groups; its `code` SHALL be unique across all groups; its
`classroom` MAY be empty. On create and edit, the study SHALL be required
(an existing entry from the studies catalog) and the level SHALL be
required, an integer between 1 and the selected study's `num_courses`
inclusive. The delete action SHALL be reachable directly from the groups
list (not only from an individual group's edit screen), and SHALL require
the admin to confirm the action before it is carried out. Every rejected
create, edit, or delete request SHALL surface a single, human-readable
message describing what went wrong — never a raw validation object or
structured error payload.

#### Scenario: Admin creates a group
- **WHEN** an admin submits a new group with a `name`, a unique `code`, an
  existing user as tutor, a study, a level within that study's range, and
  optionally a `classroom`
- **THEN** the system creates the group

#### Scenario: Creating a group without a name or code is rejected
- **WHEN** an admin submits a new group missing its `name` or its `code`
- **THEN** the system rejects the creation with a clear, readable message

#### Scenario: Duplicate group code is rejected
- **WHEN** an admin creates or edits a group with a `code` that already
  belongs to another group
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Duplicate group name is rejected
- **WHEN** an admin creates or edits a group with a `name` that already
  belongs to another group
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Editing a group without changing its own name is accepted
- **WHEN** an admin edits an existing group and resubmits its own current
  `name` unchanged (along with other fields)
- **THEN** the system accepts the save rather than rejecting it as a
  duplicate of itself

#### Scenario: Classroom is optional
- **WHEN** an admin creates or edits a group without a `classroom`
- **THEN** the system accepts the group with an empty `classroom`

#### Scenario: Creating or editing a group without a study or level is rejected
- **WHEN** an admin submits a group create or edit missing its study or its
  level
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: A level outside the study's range is rejected
- **WHEN** an admin submits a group with a `level` less than 1 or greater
  than the selected study's `num_courses`
- **THEN** the system rejects the save with a clear, readable message
  stating the valid range

#### Scenario: A level within the study's range is accepted
- **WHEN** an admin submits a group with a `level` between 1 and the
  selected study's `num_courses` inclusive
- **THEN** the system accepts the save

### Requirement: Group listing and detail show study and level
The system SHALL display each group's assigned study and level in the
groups list and in that group's dashboard header. A group with no study or
level assigned (existing groups predating this change) SHALL show a neutral
empty indicator rather than an error.

#### Scenario: A classified group shows its study and level
- **WHEN** a group has a study and level assigned
- **THEN** the groups list and the group's dashboard header display that
  study's name and the level

#### Scenario: An unclassified group shows an empty indicator
- **WHEN** a group has no study or level assigned
- **THEN** the groups list and the group's dashboard header show a neutral
  empty indicator instead of an error
