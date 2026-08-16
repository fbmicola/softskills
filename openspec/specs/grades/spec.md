# grades Specification

## Purpose

Defines how students are graded against a group's assigned competencies and how
the weighted final score is produced. Holds the core grading rules — the 0–10
one-decimal scale, the weighted average, half-up rounding on display, the
"all competencies graded" gate, and the derived (unstored) final — plus the
per-group authorization and the Avaluació grade matrix. Fills the group-average
metric on the dashboard.

## Requirements

### Requirement: A grade is stored per student and assigned competency
The system SHALL store a grade for each (student × assigned competency of the
student's group), as a value on the 0–10 scale with one decimal. Each
(student, assigned competency) pair SHALL have at most one grade. A grade SHALL
be tied to the group's assignment of the competency, so removing that competency
from the group (or deleting the student or the group) SHALL remove the
associated grades. The scale SHALL be enforced: a grade outside 0–10 SHALL be
rejected with a clear Catalan message.

#### Scenario: A grade on the 0–10 scale is stored
- **WHEN** a writer sets a grade of, e.g., 7.5 for a student on one of the
  group's assigned competencies
- **THEN** the system stores that grade for that (student, assigned competency)

#### Scenario: A grade outside the scale is rejected
- **WHEN** a writer submits a grade below 0 or above 10
- **THEN** the system rejects it with a clear Catalan message and stores nothing

#### Scenario: Removing a competency from the group removes its grades
- **WHEN** a group's competency assignment is removed (or the student or group is
  deleted)
- **THEN** the grades tied to that assignment are removed, leaving no orphans

### Requirement: The final score is a weighted average, computed only when fully graded
The system SHALL compute a student's final score as the weighted average of
their grades over the group's assigned competencies, using the per-group weights
(which sum to 100): final = Σ(grade_i × weight_i) / 100. The system SHALL keep
the raw computed value precise and SHALL display it rounded to an integer
half-up (7.4 → 7, 7.5 → 8). The final score SHALL be computed **only when every
assigned competency of the student has a grade**; if any assigned competency is
ungraded, there SHALL be no final score (it is shown empty) — the system SHALL
NOT average over a partial set. The final score SHALL be derived on read and
SHALL NOT be stored, so a later change to a weight is reflected immediately.

#### Scenario: A fully graded student has a rounded final score
- **WHEN** a student has a grade for every one of the group's assigned
  competencies
- **THEN** the system computes the weighted average, keeps the precise raw value,
  and presents it rounded to an integer half-up

#### Scenario: Half-up rounding at the boundary
- **WHEN** a student's raw weighted average is exactly 7.5
- **THEN** the displayed final score is 8 (and a raw of 7.4 displays as 7)

#### Scenario: A partially graded student has no final score
- **WHEN** at least one of the student's assigned competencies has no grade
- **THEN** the system produces no final score for that student (shown empty) and
  does not average over the graded subset

#### Scenario: Changing a weight changes finals immediately
- **WHEN** the group's weights are changed while grades exist
- **THEN** each student's final score reflects the new weights immediately, with
  no stored recomputation (the final is derived on read)

### Requirement: Entering and viewing grades is authorized per group
The system SHALL require write access to the student's group
(`requireGroupWrite` — the admin or the group's tutor) to enter, change, or
clear a grade, and read access (`requireGroupRead`) to view grades and final
scores. Observers SHALL be read-only. Every grade operation SHALL be scoped by
the group, so a student or competency assignment that does not belong to the
group in the request is treated as not found.

#### Scenario: A tutor or admin enters grades
- **WHEN** the admin or the group's tutor sets or clears a grade for a student in
  that group
- **THEN** the system performs the operation

#### Scenario: An observer cannot change grades
- **WHEN** an observer of the group attempts to set or clear a grade
- **THEN** the system denies the request

#### Scenario: Grading through the wrong group is not found
- **WHEN** a writer targets a student or competency assignment that does not
  belong to the group in the request
- **THEN** the system responds as if it does not exist (not found)

### Requirement: The Avaluació tab shows an editable grade matrix
The Avaluació tab SHALL present a matrix with one row per student and one column
per assigned competency (each column header showing the competency's weight),
plus a Final column. For a group writer each grade cell SHALL be editable on the
0–10 one-decimal scale with an immediate per-cell save; on a failed save the
previous value SHALL be restored and a plain-Catalan error shown. For observers
the cells SHALL be read-only. The Final column SHALL show the rounded final score
(with a soft grade badge) only for students whose evaluation is complete, and
empty otherwise. The matrix SHALL offer a student search and SHALL show a
completeness indicator ("N/total completes"). Below the `md` breakpoint the
matrix SHALL collapse into one card per student instead of a horizontally
scrolling table: the card header SHALL show the student's name, each
competency SHALL appear as its own row labelled "nom de la capacitat (pes%)"
with the same editable/read-only grade cell as the table, and the student's
Final score SHALL appear at the bottom of the card. At `md` and above the
matrix SHALL render as the table.

#### Scenario: A writer edits a cell with an immediate save
- **WHEN** a group writer enters a grade in a matrix cell
- **THEN** the grade is saved immediately; on failure the previous value is
  restored and a plain-Catalan error is shown

#### Scenario: An observer sees read-only cells
- **WHEN** an observer views the Avaluació tab
- **THEN** every grade cell is read-only

#### Scenario: The Final column only shows for a complete evaluation
- **WHEN** a student has every assigned competency graded
- **THEN** the Final column shows the rounded final score with a grade badge
- **WHEN** a student is missing at least one competency's grade
- **THEN** the Final column is empty for that student

#### Scenario: Searching filters the matrix by student
- **WHEN** a user types in the student search box
- **THEN** only matching students' rows (or cards, on small screens) remain
  visible, and the completeness indicator still reflects the full group

#### Scenario: The matrix collapses into cards on small screens
- **WHEN** a user views the Avaluació tab on a screen narrower than the `md`
  breakpoint
- **THEN** the matrix renders as one card per student, each showing the
  student's name, one row per competency with its "nom (pes%)" label and
  grade cell, and the Final score at the bottom of the card, instead of a
  horizontally scrolling table

#### Scenario: The matrix renders as a table at md and above
- **WHEN** a user views the Avaluació tab at the `md` breakpoint or wider
- **THEN** the matrix renders as the usual table with one row per student and
  one column per competency plus Final
