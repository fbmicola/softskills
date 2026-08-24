# groups Specification

## Purpose

Models group membership roles — the one required tutor per group and the
many-to-many observer relationship — and exposes the server-side role
lookups that the auth module's authorization guards depend on.
## Requirements
### Requirement: Every group has exactly one tutor
The system SHALL store each group with a required, non-unique `tutor_id`
foreign key referencing `users`. Every group SHALL have exactly one tutor at
all times (the field SHALL NOT be nullable). A single user MAY be the tutor
of several groups simultaneously.

#### Scenario: A group cannot be created without a tutor
- **WHEN** an attempt is made to create a group without specifying a
  `tutor_id`
- **THEN** the system rejects the creation

#### Scenario: A user can tutor multiple groups
- **WHEN** a user is already the tutor of one group
- **THEN** that same user MAY be set as the tutor of another, different
  group without restriction

### Requirement: A group may have many observers, a user may observe many groups
The system SHALL model the observer role as a many-to-many relationship via
a `group_observers` table (`group_id`, `user_id`). A group MAY have zero or
many observers; a user MAY observe zero or many groups. The same user MAY
simultaneously be the tutor of one group and an observer of a different
group.

#### Scenario: A group has multiple observers
- **WHEN** two different users are each added as an observer of the same
  group
- **THEN** both `group_observers` rows exist and both users are observers
  of that group

#### Scenario: A user observes multiple groups
- **WHEN** a user is added as an observer of two different groups
- **THEN** both `group_observers` rows exist and that user observes both
  groups

#### Scenario: A user is tutor of one group and observer of another
- **WHEN** a user is the `tutor_id` of group A and has a `group_observers`
  row for group B
- **THEN** the system permits both roles to hold simultaneously for that
  user without conflict

### Requirement: Group role lookups back authorization decisions
The system SHALL expose server-side lookups — whether a given user is the
tutor of a given group, and whether a given user is an observer of a given
group — for use by the authorization guards. These lookups SHALL query the
real `groups` and `group_observers` tables (no stub or placeholder
implementation).

#### Scenario: Tutor lookup reflects the groups table
- **WHEN** a group's `tutor_id` is a given user
- **THEN** the tutor lookup for that user and group returns true

#### Scenario: Observer lookup reflects the group_observers table
- **WHEN** a `group_observers` row exists for a given user and group
- **THEN** the observer lookup for that user and group returns true

#### Scenario: Lookups return false for unrelated users
- **WHEN** a user is neither the tutor nor an observer of a given group
- **THEN** both the tutor lookup and the observer lookup for that user and
  group return false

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

#### Scenario: Admin reassigns a group's tutor
- **WHEN** an admin updates an existing group's `tutor_id` to a different
  existing user
- **THEN** the system updates the group's tutor to the new user

#### Scenario: Non-admin cannot create, edit, or delete a group
- **WHEN** a non-admin session attempts to create, edit, or delete a group
- **THEN** the system denies the request

#### Scenario: Deleting a group from the list requires confirmation
- **WHEN** an admin clicks delete on a group directly from the groups list
- **THEN** the system asks for confirmation before deleting, and only
  proceeds if the admin confirms

#### Scenario: A validation failure never renders as a raw object
- **WHEN** an admin submits invalid input (e.g. no tutor selected, or a
  missing name) when creating or editing a group
- **THEN** the system rejects the request with a single plain-text message
  describing the problem, and the admin form displays that same plain-text
  message rather than an object or empty error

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

### Requirement: A group writer adds and removes a group's observers
The system SHALL allow a group writer — an admin or the group's own tutor, as
determined by the same `requireGroupWrite` authorization used elsewhere for
that group — to add a user as an observer of the group and to remove an
existing observer, subject to the tutor/observer exclusivity rule below. A
group's observers (read-only access) SHALL NOT be permitted to add or remove
observers, and a tutor SHALL NOT be permitted to manage observers of a group
they do not tutor.

#### Scenario: Admin adds an observer to a group
- **WHEN** an admin adds a user (who is not that group's tutor) as an
  observer of the group
- **THEN** the system creates the `group_observers` row

#### Scenario: Admin removes an observer from a group
- **WHEN** an admin removes an existing observer from a group
- **THEN** the system deletes that `group_observers` row

#### Scenario: A group's tutor adds an observer to their own group
- **WHEN** a group's tutor (not an admin) adds a user (who is not that
  group's tutor) as an observer of their own group
- **THEN** the system creates the `group_observers` row

#### Scenario: A group's tutor removes an observer from their own group
- **WHEN** a group's tutor (not an admin) removes an existing observer from
  their own group
- **THEN** the system deletes that `group_observers` row

#### Scenario: A group observer cannot manage observers
- **WHEN** a user who is only an observer of a group (not its tutor, not an
  admin) attempts to add or remove an observer of that group
- **THEN** the system denies the request

#### Scenario: A tutor cannot manage another group's observers
- **WHEN** a user who tutors group A, but is not an admin, attempts to add or
  remove an observer of a different group B
- **THEN** the system denies the request

### Requirement: A user cannot be both tutor and observer of the same group
The system SHALL reject adding a group's tutor as an observer of that same
group. When a group's tutor is reassigned, the system SHALL remove any
pre-existing `group_observers` row for the new tutor on that same group,
so no user ends up recorded as both tutor and observer of one group.

#### Scenario: Adding the group's own tutor as an observer is rejected
- **WHEN** an admin attempts to add a group's current tutor as an observer
  of that same group
- **THEN** the system rejects the request with a clear, readable message,
  not a raw error object

#### Scenario: Reassigning a tutor clears their prior observer role on that group
- **WHEN** an admin sets a group's tutor to a user who was already an
  observer of that same group
- **THEN** the system removes that user's `group_observers` row for the
  group as part of the reassignment

### Requirement: Deleting a group cascades its observer rows
The system SHALL delete a group's `group_observers` rows when the group
itself is deleted.

#### Scenario: Deleting a group removes its observer rows
- **WHEN** an admin deletes a group that has one or more observers
- **THEN** the system deletes the group and all of its `group_observers`
  rows, without affecting the observers' `users` rows

### Requirement: Group management screen uses the shared data-management pattern
The groups admin screen SHALL present groups in a searchable data table
following the shared data-management pattern: a keyword search box pinned
at the top that filters rows live as the admin types (client-side), a
header row per column, hairline row separators, and an alternating row tint
derived from the accent token (re-theming with the user's accent, never a
hardcoded stripe). Creating and editing a group SHALL happen in a modal
dialog overlaid on the same list — never a navigation to a separate page —
with a clear cancel / X that closes without saving. Deleting a group SHALL
be confirmed via an in-app confirmation dialog built from the design system
(NOT a native browser `confirm` popup). The screen SHALL be usable from phone
width up to desktop: on narrow (mobile) viewports the table SHALL collapse into
a stacked card/list layout — one card per row, each column shown as a label +
value pair with the row action icon buttons — instead of requiring horizontal
scroll, while at `md` and up it renders the normal table; the dialogs SHALL fit
the viewport (scrolling if tall). Row actions SHALL be icon buttons using the
same icon set as the sidebar, never text labels, each carrying an accessible
label (`aria-label` / tooltip); the delete action SHALL use the danger colour.
The edit dialog's observer management controls SHALL be the same shared
component used on the group page (see the observer candidate and compact-list
requirements below), not a bespoke inline block.

#### Scenario: Live keyword search filters the list
- **WHEN** an admin types a keyword into the search box above the groups
  table
- **THEN** the table filters to the matching rows (e.g. by name, code, or
  tutor) as they type, without a page reload

#### Scenario: Creating a group happens in a modal over the list
- **WHEN** an admin starts creating a new group
- **THEN** a modal dialog opens over the list (no navigation to another
  page), and cancelling or closing it via cancel / X / Escape / backdrop
  discards the entry without saving

#### Scenario: Editing a group happens in a modal over the list
- **WHEN** an admin edits an existing group from the list
- **THEN** a modal dialog opens pre-filled with that group's values
  (name, code, classroom, tutor), with the shared observer manager over the
  same list

#### Scenario: Deletion is confirmed via an in-app dialog
- **WHEN** an admin deletes a group from the list
- **THEN** an in-app design-system confirmation dialog is shown (not a
  browser popup), and the deletion proceeds only if the admin confirms

#### Scenario: Row actions are icon buttons with accessible labels
- **WHEN** an admin views a group row, or the observer manager inside the
  edit dialog
- **THEN** the edit/delete row actions and the observer add/remove controls
  are icon buttons (no text labels), each with an `aria-label` / tooltip, and
  destructive actions use the danger colour

#### Scenario: The table collapses into cards on a narrow viewport
- **WHEN** an admin views the groups screen on a narrow (mobile-width) screen
- **THEN** the table collapses into a stacked card/list layout — one card per
  group, showing each column as a label + value pair vertically with the edit
  and delete actions as icon buttons — without requiring horizontal scroll, and
  any open dialog fits the viewport

#### Scenario: The full table renders at md and up
- **WHEN** an admin views the groups screen at `md` width or wider
- **THEN** the groups are shown in the normal data table with a header row per
  column and the row action icons in an actions column

### Requirement: A user can list the groups they can access
The system SHALL expose a server-side lookup returning the groups a given
authenticated user can access — those where the user is the tutor **or** an
observer — as a deduplicated set of group summaries, scoped to that user's own
session. This backs the user's own "els meus grups" navigation and SHALL NOT
require admin privileges; it returns only the requesting user's groups, never
groups on which they have no role. An admin who is also the tutor or observer of
a group SHALL see those groups through this lookup as well (independently of the
admin-only full groups list).

#### Scenario: The lookup returns the user's tutored and observed groups
- **WHEN** an authenticated user who is the tutor of some groups and an observer
  of others requests their accessible groups
- **THEN** the system returns each of those groups exactly once (a group where
  the user is both tutor and observer is not duplicated)

#### Scenario: Groups the user has no role on are excluded
- **WHEN** an authenticated user requests their accessible groups
- **THEN** the result excludes every group on which the user is neither tutor
  nor observer

#### Scenario: A user with no group roles gets an empty list
- **WHEN** an authenticated user who neither tutors nor observes any group
  requests their accessible groups
- **THEN** the system returns an empty list

### Requirement: Admins reach a group's students from group management
The groups admin screen SHALL provide, on each group row, an icon-button action
using the same icon set as the other row actions — with an accessible label
(`aria-label` / tooltip) — that navigates to that group's page, where the
group's students are managed. This gives admins a navigation entry point to a
group's students without a deep link (the "els meus grups" sidebar entry serves
tutors and observers). The action is navigation only; access to the group page
remains governed by the existing group-read authorization.

#### Scenario: Admin opens a group's students from the groups list
- **WHEN** an admin activates the "veure alumnes" action on a group row in the
  groups management screen
- **THEN** the application navigates to that group's page, where the group's
  students are shown and managed

### Requirement: Observer candidate picker returns only eligible users, minimally
The system SHALL expose a server-side, `requireGroupWrite`-gated lookup of
observer candidates for a group — users who are neither that group's current
tutor nor already recorded as one of its observers — returning only the
minimal fields needed to pick one (id and display name), never full user
records (email, `isAdmin`, or other fields). This lookup SHALL be usable by
both an admin and the group's own tutor, and SHALL NOT be reachable by a
group's observers or by a tutor for a group they do not tutor.

#### Scenario: Candidates exclude the tutor and existing observers
- **WHEN** a group writer requests the observer candidates for a group
- **THEN** the result excludes that group's current tutor and every user
  already recorded as an observer of that group

#### Scenario: Candidate records expose only id and name
- **WHEN** a group writer requests the observer candidates for a group
- **THEN** each returned candidate contains only an id and a display name,
  with no email, admin flag, or other user fields

#### Scenario: A group's tutor can fetch their own group's candidates
- **WHEN** a group's tutor (not an admin) requests the observer candidates
  for their own group
- **THEN** the system returns the candidate list rather than denying the
  request

#### Scenario: A non-writer cannot fetch observer candidates
- **WHEN** a user who is only an observer of a group, or who has no role on
  the group, requests its observer candidates
- **THEN** the system denies the request

### Requirement: Observer list stays compact regardless of team size
The system SHALL render the observer list shown when managing a group's
observers — whether opened from the admin screen's edit dialog or from the
group page — as a compact, internally scrollable list rather than expanding
the surrounding dialog or section as the number of observers grows.

#### Scenario: A group with many observers stays compact
- **WHEN** a group has enough observers that listing them all would
  otherwise grow past a normal dialog/section height
- **THEN** the observer list scrolls within its own fixed-height container
  instead of expanding the dialog or section

