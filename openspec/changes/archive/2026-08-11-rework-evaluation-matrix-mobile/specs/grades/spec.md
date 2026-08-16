## MODIFIED Requirements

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
