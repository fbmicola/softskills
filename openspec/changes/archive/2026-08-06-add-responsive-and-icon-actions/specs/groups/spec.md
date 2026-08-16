## MODIFIED Requirements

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
the viewport (scrolling if tall). Row actions — including the observer
add/remove controls
in the edit dialog — SHALL be icon buttons using the same icon set as the
sidebar, never text labels, each carrying an accessible label (`aria-label` /
tooltip); the delete action SHALL use the danger colour.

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
  (name, code, classroom, tutor, observers), over the same list

#### Scenario: Deletion is confirmed via an in-app dialog
- **WHEN** an admin deletes a group from the list
- **THEN** an in-app design-system confirmation dialog is shown (not a
  browser popup), and the deletion proceeds only if the admin confirms

#### Scenario: Row actions are icon buttons with accessible labels
- **WHEN** an admin views a group row, or the observer list inside the edit
  dialog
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
