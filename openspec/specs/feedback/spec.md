# feedback Specification

## Purpose

Defines bulk feedback emails to students: a deterministic Catalan template
built from each student's current grades and final score, eligibility rules
(complete evaluation and an email on file), sending through Postmark's batch
API, a per-group one-send-per-hour rate limit, a durable audit/rate-limiting
log that never stores the email body, and authorization requiring group-write
access to trigger a send.

## Requirements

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

### Requirement: Only students with a complete final score and an email are eligible
The system SHALL only send a feedback email to a student who (a) has a
complete final score (every one of the group's assigned competencies graded,
consistent with the app's existing "grades are mandatory for a final score"
rule) and (b) has an email address on file. A student missing either SHALL be
omitted from sending and reported with the specific reason
("falten notes" / "falta correu"); a student missing both SHALL be reported
for the missing-grades reason (grading precedes the email question).

#### Scenario: A student with a complete evaluation and an email is eligible
- **WHEN** the system evaluates a student who has every assigned competency
  graded and has an email on file
- **THEN** that student is included in the send

#### Scenario: A student with an incomplete evaluation is omitted
- **WHEN** the system evaluates a student missing a grade for one or more of
  the group's assigned competencies
- **THEN** that student is omitted from sending and reported with the reason
  "falten notes", regardless of whether they have an email on file

#### Scenario: A fully-graded student with no email is omitted
- **WHEN** the system evaluates a student with a complete final score but no
  email address on file
- **THEN** that student is omitted from sending and reported with the reason
  "falta correu"

### Requirement: Feedback is sent via Postmark's batch API
The system SHALL send eligible students' feedback emails through Postmark's
batch send endpoint, one message per eligible student, with `From` and
`Reply-To` set to the fixed address `info@insbaixcamp.org`, `Bcc` set to the
group's tutor, and a dedicated Postmark message stream. The Postmark server
token SHALL be read from the `POSTMARK_SERVER_TOKEN` environment variable and
SHALL NOT appear in the repository. The system SHALL record, per student, the
per-message success/failure status Postmark's batch response returns for that
message, and the UI SHALL be informed of which students failed. The send
request MAY include a validated list of per-student body overrides
(`studentId` + `body`, each a valid uuid and a non-empty string within a
reasonable length limit); for each eligible student, the system SHALL use
that student's override body if one was supplied and is valid, and the
template-composed body otherwise. An override supplied for a `studentId` that
is not among the currently (re-)computed eligible students SHALL be ignored
without error and SHALL NOT cause an email to be sent to that student or to
any recipient not already determined by eligibility.

#### Scenario: Each eligible student's email is sent with fixed sender fields
- **WHEN** the system sends feedback to the group's eligible students
- **THEN** every message uses `From = info@insbaixcamp.org`,
  `Reply-To = info@insbaixcamp.org`, `Bcc` addressed to the group's tutor, and
  the dedicated message stream

#### Scenario: A per-message Postmark failure is reported, not silently dropped
- **WHEN** Postmark's batch response reports a failure for one student's
  message while others succeed
- **THEN** the system records that student's send as failed and the UI shows
  which student(s) failed, while the successful sends are unaffected

#### Scenario: A valid override is used instead of the template body
- **WHEN** the send request includes a valid override for an eligible
  student
- **THEN** the system sends that student's override body instead of the
  template-composed body, and the subject remains the template subject

#### Scenario: An override for a non-eligible student is ignored
- **WHEN** the send request includes an override whose `studentId` is not
  among the currently eligible students (omitted by eligibility, or not a
  student of this group)
- **THEN** the system ignores that override entirely and does not send an
  email to that `studentId`

### Requirement: A group allows at most one bulk feedback send per hour
The system SHALL reject a feedback send request for a group if that group's
most recent recorded send attempt (successful or failed) is less than 60
minutes old, stating the time at which sending will be available again. The
remaining wait SHALL be computed from the durable send record, not from
in-memory state, so it survives a server restart and is consistent across
server instances.

#### Scenario: A send within the cooldown window is rejected
- **WHEN** a group-writer requests a feedback send for a group whose last
  recorded send attempt was less than 60 minutes ago
- **THEN** the system rejects the request and states the time sending will
  next be available, without sending any email

#### Scenario: A send after the cooldown window succeeds
- **WHEN** a group-writer requests a feedback send for a group whose last
  recorded send attempt (if any) was 60 minutes ago or more
- **THEN** the system proceeds with composing and sending feedback to the
  group's eligible students

### Requirement: Every feedback send attempt is recorded for audit and rate-limiting
The system SHALL record one row per attempted student per feedback send
— including the student, the group, the sending user (at the time of
sending), the recipient email address, the timestamp, and the resulting
status/Postmark message id (or error) — in a durable log. This log SHALL be
the sole source used both to audit past sends and to compute the group's
rate-limit window. The system SHALL NOT log or persist the composed email
body anywhere. The sending user reference SHALL be nullable: if the sending
user is later deleted, their existing send records SHALL be preserved with
the sender reference set to `NULL` rather than being deleted or blocking
the user's deletion — every other recorded field (group, student, recipient
email, timestamp, status) SHALL remain unchanged, and the group's rate-limit
computation (based on the record's timestamp) SHALL be unaffected.

#### Scenario: A successful send is recorded with its Postmark id
- **WHEN** a feedback email to a student succeeds
- **THEN** a record is stored with that student, the group, the sending user,
  the recipient email, the timestamp, and Postmark's message id for that send

#### Scenario: A failed send is recorded with its error
- **WHEN** a feedback email to a student fails
- **THEN** a record is stored with that student, the group, the sending user,
  the recipient email, the timestamp, and the failure reason, distinct from a
  successful record

#### Scenario: The email body itself is never persisted
- **WHEN** any feedback email is composed and sent, successfully or not
- **THEN** no stored record contains the email's subject or body text —
  only recipient, status, and identifying metadata

#### Scenario: Deleting the sending user preserves the send record with a null sender
- **WHEN** a user who has previously sent feedback is deleted
- **THEN** their existing `feedback_sends` records are preserved with the
  sender reference set to `NULL`, and every other field on those records
  (group, student, recipient email, timestamp, status) is unchanged

#### Scenario: A group's rate limit is unaffected by a deleted sender
- **WHEN** a group's most recent feedback send was made by a user who has
  since been deleted
- **THEN** the group's one-send-per-hour rate limit is still computed
  correctly from that record's timestamp, regardless of the now-null sender

### Requirement: Sending feedback requires group-write access
The system SHALL allow triggering a feedback send only to a session with
write access to the group (the admin or the group's tutor,
`requireGroupWrite`). Observers SHALL NOT be able to trigger a send.

#### Scenario: Admin or tutor can send feedback
- **WHEN** the admin or the group's tutor triggers a feedback send for that
  group
- **THEN** the system processes the request (subject to eligibility and the
  rate limit)

#### Scenario: An observer cannot send feedback
- **WHEN** an observer of the group attempts to trigger a feedback send
- **THEN** the system denies the request and sends nothing
