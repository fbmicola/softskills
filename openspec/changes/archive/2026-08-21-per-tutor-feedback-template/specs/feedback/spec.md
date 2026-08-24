## MODIFIED Requirements

### Requirement: The feedback email body is a deterministic template
The system SHALL compose each feedback email's default body deterministically
— no AI, no server-side free text generation — from two parts: (1) prose
seeded by the group's tutor's own feedback template (salutation, intro, and
an optional closing — see "A user's feedback email template is a per-user
preference" in `user-preferences`), falling back to the system default text
for any slot the tutor has not set, with `{nom}` and `{grup}` substituted for
the recipient student's first name and the group's name respectively; and
(2) fixed blocks that are always code-rendered and are never altered or
omitted by any template: a block listing every one of the group's assigned
competencies with that student's score, the student's final score (rounded
half-up, exactly as displayed elsewhere in the app), and a fixed footer
stating the email is automated, does not accept replies, and that any
question should go to the group's tutor. Every default/fixed user-facing
string SHALL be centralized (not inline in the sending/business logic) and
SHALL be in Catalan. This composed body SHALL serve as the seed of an
editable field in the Feedback tab: a group-writer MAY replace it with their
own text before sending (see "The Feedback tab lets a group-writer edit each
eligible student's body before sending" in `group-dashboard`), in which case
the edited text is what is sent instead of the composed body for that
student, entirely in the browser and never persisted server-side.

#### Scenario: The body reflects the student's current data
- **WHEN** the system composes a feedback email's default body for an
  eligible student
- **THEN** the body lists every one of the group's assigned competencies with
  that student's score and the student's final score, rounded the same way as
  the rest of the app, sourced from the database at composition time

#### Scenario: The footer states the email is automated and non-reply
- **WHEN** a feedback email's default body is composed for any student
- **THEN** it includes a fixed footer stating it is an automated email that
  does not accept replies and that questions should go to the tutor

#### Scenario: An edited body replaces the template body for that student
- **WHEN** a group-writer has edited a student's previewed body before
  confirming the send
- **THEN** the edited text is sent to that student instead of the
  template-composed body

#### Scenario: The group's tutor's saved template seeds the prose
- **WHEN** the system composes a feedback email's default body for a group
  whose tutor has saved a custom salutation, intro, or closing
- **THEN** the composed prose uses that tutor's saved text (with `{nom}`/
  `{grup}` substituted) for the slots they set, and the system default text
  for any slot they left unset

#### Scenario: Fixed blocks cannot be altered or omitted by any template
- **WHEN** the system composes a feedback email's default body, regardless of
  the tutor's saved template content
- **THEN** the competency-scores block, the final-score line, and the footer
  are always present and always code-rendered exactly as specified — no
  template field can change, remove, or reorder them

#### Scenario: The tutor's template is resolved from the group, not the sender
- **WHEN** an admin (not the group's own tutor) triggers a feedback send for
  a group
- **THEN** the composed prose uses the group's tutor's saved template, not
  the admin's own

#### Scenario: A malformed placeholder never leaks unsubstituted into an email
- **WHEN** a tutor's saved template field contains only the allowed
  placeholders `{nom}`/`{grup}`
- **THEN** the composed body never contains a literal, unsubstituted `{...}`
  token (any other token would have been rejected at save time — see
  `user-preferences`)
