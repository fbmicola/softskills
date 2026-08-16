## RENAMED Requirements

- FROM: `### Requirement: Avaluació and Feedback tabs are reserved placeholders`
- TO: `### Requirement: Feedback tab is a reserved placeholder`

## MODIFIED Requirements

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

## ADDED Requirements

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

## REMOVED Requirements

### Requirement: Reserved actions are inert coming-soon placeholders
**Reason**: "Exportar xlsx" is no longer a reserved, inert placeholder — it now
performs a real export of the group's evaluation matrix.
**Migration**: See the new requirement "Avaluació toolbar's Exportar xlsx
action is functional and read-gated" in this capability, and the
`evaluation-export` capability for what the export produces.
