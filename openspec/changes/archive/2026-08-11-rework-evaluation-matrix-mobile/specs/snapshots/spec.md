## MODIFIED Requirements

### Requirement: Snapshots are browsable by date and viewed read-only
The system SHALL let anyone with read access (`requireGroupRead`) browse a
group's snapshots by date and open one to view its frozen matrix: the snapshot's
competencies (with the stored weights), each student's stored grades, and the
final scores computed from the stored weights (so the historical finals match
what was shown at the time). The historical view SHALL be read-only for everyone,
including writers. Below the `md` breakpoint the historical matrix SHALL use
the same per-student card layout as the live Avaluació matrix (student name as
the card header, one row per competency labelled "nom (pes%)" with its stored
grade, and the final score at the bottom of the card), read-only throughout.

#### Scenario: A user browses snapshot dates
- **WHEN** a user with read access views a group's snapshot history
- **THEN** the system lists the snapshot dates

#### Scenario: Opening a snapshot shows the frozen matrix
- **WHEN** a user opens a snapshot by its date
- **THEN** the system shows the frozen grades and weights and the final scores
  computed from those stored weights, read-only

#### Scenario: The historical matrix collapses into cards on small screens
- **WHEN** a user opens a snapshot on a screen narrower than the `md`
  breakpoint
- **THEN** the frozen matrix renders as one read-only card per student,
  matching the live matrix's mobile card layout, instead of a horizontally
  scrolling table
