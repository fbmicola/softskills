## RENAMED Requirements

- FROM: `### Requirement: Feedback tab is a reserved placeholder`
- TO: `### Requirement: Feedback tab is functional`

## MODIFIED Requirements

### Requirement: Feedback tab is functional
The **Avaluació** tab SHALL host the students × competencies grade matrix (see
the `grades` capability for the matrix's behavior). The **Feedback** tab
SHALL be selectable and SHALL show, for a session with group-write access,
the group's students with their feedback eligibility (see the `feedback`
capability), a preview of the composed email, and an "Enviar feedback" action
gated on group-write access; for a session with only group-read access
(an observer), the tab SHALL show the same eligibility list read-only, with
no send action. It is no longer a reserved placeholder tab.

While a send is in progress, the "Enviar feedback" action SHALL be disabled
and SHALL show a progress state (e.g. an "Enviant…" label and/or spinner) so
it cannot be triggered a second time. On completion, the tab SHALL show a
clear success confirmation ("S'ha enviat el feedback correctament") together
with the counts sent/omitted and any per-student failures.

#### Scenario: The Avaluació tab hosts the grade matrix
- **WHEN** a user selects the Avaluació tab
- **THEN** it shows the students × competencies grade matrix, not a
  placeholder

#### Scenario: The send action shows progress and cannot be re-triggered
- **WHEN** a group-writer confirms an "Enviar feedback" send and it is being
  processed
- **THEN** the action is disabled and shows an "Enviant…" progress state until
  the request resolves, so a second click cannot start another send

#### Scenario: A completed send shows a success confirmation
- **WHEN** a feedback send finishes successfully
- **THEN** the tab shows a clear "S'ha enviat el feedback correctament"
  confirmation with the number of students it was sent to (and any that
  failed or were omitted)

#### Scenario: A group-writer sees the feedback list and send action
- **WHEN** the admin or the group's tutor selects the Feedback tab
- **THEN** it shows the group's students with their feedback eligibility, an
  email preview, and an enabled "Enviar feedback" action

#### Scenario: An observer sees a read-only feedback list
- **WHEN** an observer of the group selects the Feedback tab
- **THEN** it shows the same eligibility list but no "Enviar feedback" action
