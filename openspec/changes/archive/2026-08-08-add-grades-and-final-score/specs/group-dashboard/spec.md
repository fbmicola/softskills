## MODIFIED Requirements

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
