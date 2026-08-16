## ADDED Requirements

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
The dashboard header SHALL show the group's name, code, classroom, and tutor. It
SHALL include a reserved **"Guardar avaluació actual"** action (the group
snapshot), which SHALL be labelled exactly that and never "foto". In this change
the action is a placeholder only (see the reserved-actions requirement).

#### Scenario: The header shows the group identity
- **WHEN** a user opens a group's page
- **THEN** the header shows the group's name, code, classroom, and tutor

### Requirement: Always-visible summary metrics strip
The dashboard SHALL show a summary metrics strip, visible regardless of the
selected tab, with: the number of students, the number of competencies, the
group's weight status, and the group average. All metrics SHALL be derived from
existing data. The weight status SHALL reflect the group's assigned competency
weights: a neutral "no competencies" state when none are assigned, a success
state when the weights sum to 100%, and a warning state (showing the current
sum) otherwise. Any metric with no underlying data yet — the group average,
since grades do not exist — SHALL render as empty ("—") rather than a fabricated
value.

#### Scenario: Metrics reflect existing data
- **WHEN** a user views the metrics strip for a group
- **THEN** it shows the students count, the competencies count, and the weight
  status computed from the group's data

#### Scenario: The weight status mirrors the 100% rule
- **WHEN** a group's assigned competency weights sum to 100
- **THEN** the weight status shows a success (100%) state; and when they do not
  sum to 100 it shows a warning with the current sum; and when no competencies
  are assigned it shows a neutral "no competencies" state

#### Scenario: A metric without data shows a dash
- **WHEN** the group average has no underlying data (no grades yet)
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

### Requirement: Avaluació and Feedback tabs are reserved placeholders
The **Avaluació** tab SHALL render an empty placeholder ready to host the future
students × competencies grade matrix, and its toolbar SHALL include a reserved
**"Exportar xlsx"** action as a placeholder. The **Feedback** tab SHALL be
selectable and render an "aviat" (coming soon) empty state with no
functionality. Neither tab performs any grading, export, or feedback action in
this change.

#### Scenario: The Avaluació tab shows a placeholder
- **WHEN** a user selects the Avaluació tab
- **THEN** it shows an empty placeholder for the forthcoming grade matrix and a
  reserved "Exportar xlsx" action (not a working export)

#### Scenario: The Feedback tab shows a coming-soon state
- **WHEN** a user selects the Feedback tab
- **THEN** it shows an "aviat" empty state and offers no functionality

### Requirement: Reserved actions are inert coming-soon placeholders
The reserved actions SHALL be rendered as disabled placeholders with a
coming-soon ("aviat") hint, never as active-looking controls that appear to
work: "Guardar avaluació actual" (header) and "Exportar xlsx" (Avaluació
toolbar). They SHALL be shown only to a session with group-write access
(admin/tutor); observers, being read-only, SHALL NOT see them.

#### Scenario: Reserved actions are disabled with a coming-soon hint
- **WHEN** a writer (admin or tutor) views the dashboard
- **THEN** "Guardar avaluació actual" and "Exportar xlsx" appear as disabled
  controls with an "aviat" hint and perform no action when interacted with

#### Scenario: Observers do not see the reserved write actions
- **WHEN** an observer views the dashboard
- **THEN** the reserved write actions are not shown
