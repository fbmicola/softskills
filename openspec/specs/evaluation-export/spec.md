# evaluation-export Specification

## Purpose

Defines the server endpoint that exports a group's Avaluació matrix as a
downloadable `.xlsx` file: its columns and cell rules (mirroring the on-screen
matrix and the `grades` capability's completeness rule), the download's
filename and headers, its read-only authorization, and behavior for groups
with no students or no assigned competencies.

## Requirements

### Requirement: Exporting a group's evaluation produces an xlsx matrix
The system SHALL provide a server endpoint that generates a `.xlsx` file
representing a group's Avaluació matrix: one row per student, with columns
Nom, one column per the group's assigned competencies (in the same set and
order as the on-screen matrix), and Nota. The endpoint SHALL reuse the grades
module's matrix data and weighted-average calculation (`getMatrix`,
`finalScore`) rather than recomputing or duplicating that logic.

#### Scenario: Exporting a group's evaluation
- **WHEN** an authorized user requests the export for a group
- **THEN** the system returns an `.xlsx` file with one row per student and
  columns Nom + one per assigned competency + Nota, matching the data shown in
  the group's Avaluació matrix

### Requirement: Competency column headers show name and weight
Each competency column header in the exported file SHALL be formatted as
`"<name> (<weight>%)"`, combining the competency's name and its integer weight
in the group.

#### Scenario: A competency header shows its weight
- **WHEN** a group has an assigned competency named "Comunicació" weighted 40%
- **THEN** its column header in the export reads `"Comunicació (40%)"`

### Requirement: Grade cells reflect the raw grade or are blank
Each competency cell SHALL contain the student's grade for that competency
(0–10, one decimal) when set. A cell for a (student, competency) pair with no
grade SHALL be blank — never `0`, never a dash or other placeholder text.

#### Scenario: A graded cell shows the grade
- **WHEN** a student has a grade of 7.5 for a competency
- **THEN** that cell in the export shows `7.5`

#### Scenario: An ungraded cell is blank
- **WHEN** a student has no grade for one of the group's assigned competencies
- **THEN** that cell in the export is blank

### Requirement: The Nota column reflects the same completeness rule as the UI
The Nota column SHALL show the student's rounded (half-up) final score only
when every one of the group's assigned competencies is graded for that
student — the same completeness rule used by the Avaluació matrix's Final
column and the grades module's `finalScore`. For a student missing any grade,
the Nota cell SHALL be blank; the export SHALL NOT average over a partial set.

#### Scenario: A fully graded student has a Nota value
- **WHEN** a student has a grade for every one of the group's assigned
  competencies
- **THEN** their Nota cell shows the rounded (half-up) final score

#### Scenario: A partially graded student has a blank Nota
- **WHEN** a student is missing a grade for at least one assigned competency
- **THEN** their Nota cell is blank

### Requirement: The export file is named and delivered as a download
The response SHALL be delivered as a binary `.xlsx` attachment: an xlsx
`Content-Type`, `Content-Disposition: attachment`, and a filename of the form
`avaluacio-[codi-grup]-[data].xlsx`, where `[data]` is the current date
(`YYYY-MM-DD`) and `[codi-grup]` is the group's code, sanitized to filename-safe
characters (falling back to the group's id if sanitizing the code would leave
it empty).

#### Scenario: The download has the expected filename and headers
- **WHEN** a user exports the evaluation for group code `2A` on 2026-08-09
- **THEN** the response has an xlsx `Content-Type`, `Content-Disposition:
  attachment`, and filename `avaluacio-2A-2026-08-09.xlsx`

### Requirement: Exporting is a read-only operation, open to observers
The export endpoint SHALL require only read access to the group
(`requireGroupRead`): admin, the group's tutor, and any of its observers can
all export. A user without at least read access to the group SHALL be denied.

#### Scenario: An observer can export
- **WHEN** an observer of a group requests its evaluation export
- **THEN** the system returns the `.xlsx` file

#### Scenario: A user without access to the group is denied
- **WHEN** a user with no role (admin, tutor, or observer) on a group
  requests its evaluation export
- **THEN** the system denies the request

### Requirement: A group with no students or no competencies still exports
The endpoint SHALL NOT error when the group has no students, no assigned
competencies, or both — it SHALL produce a valid `.xlsx` file reflecting that
empty state (a header row only, or a header row plus student rows with no
competency columns) rather than failing.

#### Scenario: A group with no students exports a header-only file
- **WHEN** a user exports the evaluation for a group with no students
- **THEN** the system returns a valid `.xlsx` file containing only the header
  row

#### Scenario: A group with no assigned competencies exports Nom and Nota only
- **WHEN** a user exports the evaluation for a group with students but no
  assigned competencies
- **THEN** the system returns a valid `.xlsx` file with a Nom column, no
  competency columns, and a blank Nota for every student
