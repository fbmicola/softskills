## MODIFIED Requirements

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
