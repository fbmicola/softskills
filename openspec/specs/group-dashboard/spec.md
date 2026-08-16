# group-dashboard Specification

## Purpose

Defines the composition of the per-group page (`app/(app)/groups/[id]`) as a
dashboard: a group header, an always-visible summary metrics strip, and
full-width tabs (Alumnes, Capacitats, Avaluació default, Feedback reserved) into
which the students, competencies, and grade matrix sections plug. It specifies
the layout, the metrics derived from existing data (with empty states for data
that does not exist yet), and the Feedback reserved placeholder tab — no new
domain data or logic, and no change to authorization.

## Requirements

### Requirement: The group page is a dashboard with header, metrics, and tabs
The per-group page (`app/(app)/groups/[id]`) SHALL be presented as a dashboard
composed of a group header, an always-visible summary metrics strip, and a set
of full-width tabs. The page SHALL remain governed by `requireGroupRead`, and
write affordances within it SHALL remain gated on `requireGroupWrite` (observers
read-only); this change introduces no new authorization. The dashboard is a
composition of existing pieces — it introduces no new domain data or logic.

#### Scenario: The group page renders as a dashboard
- **WHEN** a user with read access opens a group's page
- **THEN** the page shows the group header, the summary metrics strip, and the
  full-width tabs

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

### Requirement: Always-visible summary metrics strip
The dashboard SHALL show a summary metrics strip, visible regardless of the
selected tab, with: the number of students, the number of competencies, the
group's weight status, and the group average. All metrics SHALL be derived from
existing data. The weight status SHALL reflect the group's assigned competency
weights: a neutral "no competencies" state when none are assigned, a success
state when the weights sum to 100%, and a warning state (showing the current
sum) otherwise. The group average SHALL be the average of the final scores of the
students whose evaluation is complete (every assigned competency graded),
displayed rounded to an integer half-up like a final score; when no student has a
complete evaluation, the average SHALL render as empty ("—") rather than a
fabricated value.

#### Scenario: Metrics reflect existing data
- **WHEN** a user views the metrics strip for a group
- **THEN** it shows the students count, the competencies count, and the weight
  status computed from the group's data

#### Scenario: The weight status mirrors the 100% rule
- **WHEN** a group's assigned competency weights sum to 100
- **THEN** the weight status shows a success (100%) state; and when they do not
  sum to 100 it shows a warning with the current sum; and when no competencies
  are assigned it shows a neutral "no competencies" state

#### Scenario: The group average is the average of complete finals
- **WHEN** one or more students in the group have a complete evaluation
- **THEN** the group average shows the average of those students' final scores,
  rounded to an integer half-up

#### Scenario: The average is a dash when no evaluation is complete
- **WHEN** no student in the group has every assigned competency graded
- **THEN** the average metric renders as "—" and no value is invented

### Requirement: Full-width tabs with Avaluació as the default
The dashboard SHALL present full-width tabs: **Alumnes**, **Capacitats**,
**Avaluació**, and **Feedback**. Opening a group's page SHALL select the
**Avaluació** tab by default. The **Alumnes** tab SHALL host the existing
students management section and the **Capacitats** tab the existing
competencies/weights section, both unchanged in behavior. The tabs SHALL be
keyboard-accessible and each SHALL render at full width.

#### Scenario: The dashboard opens on the Avaluació tab
- **WHEN** a user opens a group's page
- **THEN** the Avaluació tab is the active tab

#### Scenario: Alumnes and Capacitats host the existing sections
- **WHEN** a user selects the Alumnes tab, then the Capacitats tab
- **THEN** the Alumnes tab shows the students management section and the
  Capacitats tab shows the competencies/weights section, each behaving as before

### Requirement: Feedback tab is a reserved placeholder
The **Avaluació** tab SHALL host the students × competencies grade matrix (see
the `grades` capability for the matrix's behavior) — it is no longer a
placeholder. The **Feedback** tab SHALL be selectable and render an "aviat"
(coming soon) empty state with no functionality; it remains the only reserved
placeholder tab.

#### Scenario: The Avaluació tab hosts the grade matrix
- **WHEN** a user selects the Avaluació tab
- **THEN** it shows the students × competencies grade matrix, not a
  placeholder

#### Scenario: The Feedback tab shows a coming-soon state
- **WHEN** a user selects the Feedback tab
- **THEN** it shows an "aviat" empty state and offers no functionality

### Requirement: Avaluació toolbar's Exportar xlsx action is functional and read-gated
The Avaluació toolbar's "Exportar xlsx" action SHALL be an enabled control —
not a disabled placeholder — and SHALL be shown to any user with read access
to the group (admin, tutor, or any of its observers), reflecting that
exporting is a read-only operation. Activating it SHALL trigger the group's
evaluation export (see the `evaluation-export` capability for what the
downloaded file contains). The header's "Guardar avaluació actual" action is
unaffected by this requirement and remains gated to group-write access
(admin/tutor).

#### Scenario: The export action is enabled for any reader, including observers
- **WHEN** a user with read access to the group — admin, tutor, or an
  observer — views the Avaluació toolbar
- **THEN** "Exportar xlsx" appears as an enabled control, with no "aviat" hint
  and no disabled state

#### Scenario: Activating the action downloads the group's evaluation
- **WHEN** a user activates "Exportar xlsx"
- **THEN** the browser downloads the group's evaluation matrix as a `.xlsx`
  file
