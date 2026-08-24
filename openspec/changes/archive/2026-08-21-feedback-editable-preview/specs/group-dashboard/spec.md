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

For a group-writer, each eligible student's previewed body SHALL be an
editable field, seeded with the template-composed body, with a per-student
"Restaura plantilla" action that reverts that student's field back to the
template body. Editing SHALL NOT be offered for omitted students. Edits made
in the tab SHALL exist only as page state: they SHALL NOT be saved anywhere,
and leaving the tab or reloading the page SHALL discard them, returning to
the template-composed body on next load. Confirming "Enviar feedback" SHALL
send each eligible student's currently edited body if one exists, or the
template body otherwise.

While a send is in progress, the "Enviar feedback" action SHALL be disabled
and SHALL show a progress state (e.g. an "Enviant…" label and/or spinner) so
it cannot be triggered a second time. On completion, the tab SHALL show a
clear success confirmation ("S'ha enviat el feedback correctament") together
with the counts sent/omitted and any per-student failures.

#### Scenario: The Avaluació tab hosts the grade matrix
- **WHEN** a user selects the Avaluació tab
- **THEN** it shows the students × competencies grade matrix, not a
  placeholder

#### Scenario: A group-writer can edit an eligible student's previewed body
- **WHEN** a group-writer edits the previewed body of an eligible student
- **THEN** the field shows the edited text, and sending feedback for that
  student uses the edited text instead of the template body

#### Scenario: Restaura plantilla reverts to the template body
- **WHEN** a group-writer activates "Restaura plantilla" for a student whose
  previewed body they had edited
- **THEN** that student's field reverts to the template-composed body

#### Scenario: Omitted students are never editable
- **WHEN** a group-writer views the Feedback tab
- **THEN** no editing affordance is offered for students omitted from
  sending (missing grades or missing email)

#### Scenario: Edits are discarded on leaving the tab or reloading
- **WHEN** a group-writer has edited one or more students' bodies and then
  navigates away from the Feedback tab or reloads the page
- **THEN** the edits are lost, and the tab shows the template-composed body
  again on next load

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
- **THEN** it shows the same eligibility list but no "Enviar feedback" action,
  and no editing affordance
