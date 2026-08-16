## MODIFIED Requirements

### Requirement: Group header
The dashboard header SHALL show the group's name, code, classroom, and tutor. It
SHALL include a **"Guardar avaluació actual"** action (the group snapshot),
labelled exactly that and never "foto", shown only to a session with group-write
access (admin/tutor). Activating it SHALL create the group's snapshot for the
current date (see the `snapshots` capability); it is no longer an inert
placeholder.

#### Scenario: The header shows the group identity
- **WHEN** a user opens a group's page
- **THEN** the header shows the group's name, code, classroom, and tutor

#### Scenario: A writer saves the current evaluation from the header
- **WHEN** a group writer activates "Guardar avaluació actual"
- **THEN** the system creates (or overwrites today's) group snapshot, and the
  action is not an inert placeholder

### Requirement: Reserved actions are inert coming-soon placeholders
The reserved action "Exportar xlsx" (Avaluació toolbar) SHALL be rendered as a
disabled placeholder with a coming-soon ("aviat") hint, never as an
active-looking control that appears to work. It SHALL be shown only to a session
with group-write access (admin/tutor); observers, being read-only, SHALL NOT see
it. (The header "Guardar avaluació actual" action is now functional — see the
Group header requirement — and is no longer a reserved placeholder.)

#### Scenario: Exportar xlsx is disabled with a coming-soon hint
- **WHEN** a writer (admin or tutor) views the Avaluació toolbar
- **THEN** "Exportar xlsx" appears as a disabled control with an "aviat" hint and
  performs no action when interacted with

#### Scenario: Observers do not see the reserved write action
- **WHEN** an observer views the dashboard
- **THEN** the reserved "Exportar xlsx" action is not shown
