## MODIFIED Requirements

### Requirement: Group header
The dashboard header SHALL show the group's name, code, classroom, and tutor.
It SHALL include a **"Guardar avaluació actual"** action (the group
snapshot), labelled exactly that and never "foto", shown only to a session
with group-write access (admin/tutor). Activating it SHALL create the
group's snapshot for the current date (see the `snapshots` capability). It
SHALL also include a **"Gestiona observadors"** action, shown only to a
session with group-write access (admin/tutor), that opens a dialog for
adding and removing the group's observers (see the `groups` capability for
the underlying authorization, candidate list, and compact/scrollable list
requirements). Neither action is an inert placeholder.

#### Scenario: The header shows the group identity
- **WHEN** a user opens a group's page
- **THEN** the header shows the group's name, code, classroom, and tutor

#### Scenario: A writer saves the current evaluation from the header
- **WHEN** a group writer activates "Guardar avaluació actual"
- **THEN** the system creates (or overwrites today's) group snapshot, and the
  action is not an inert placeholder

#### Scenario: A writer manages observers from the header
- **WHEN** a group writer (admin or the group's tutor) activates "Gestiona
  observadors"
- **THEN** a dialog opens over the page for adding and removing the group's
  observers

#### Scenario: A read-only observer does not see the observer-management action
- **WHEN** a user who only observes the group (read-only access) opens the
  group's page
- **THEN** "Gestiona observadors" is not shown, alongside "Guardar avaluació
  actual" also being hidden
