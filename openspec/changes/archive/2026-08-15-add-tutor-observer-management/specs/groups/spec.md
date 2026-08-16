## RENAMED Requirements

- FROM: `### Requirement: Admin adds and removes a group's observers`
- TO: `### Requirement: A group writer adds and removes a group's observers`

## MODIFIED Requirements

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

## ADDED Requirements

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
