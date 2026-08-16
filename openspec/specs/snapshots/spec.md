# snapshots Specification

## Purpose

Point-in-time freezes of a group's grades (competency snapshots). A tutor can
freeze the whole group's grades at a date, browse them by date read-only, and
restore them. Each snapshot is a self-contained historical copy (grade, weight,
competency identity and frozen name per student × competency), identified by date
(one per day, overwrite same day). Restore returns the group's grades and weights
to the frozen state and is blocked unless the group's current competencies match
the snapshot's. All operations are per-group authorized and isolated, and cascade
on group/student deletion.

## Requirements

### Requirement: A snapshot freezes a group's grades, one per date
The system SHALL let a group writer (the admin or the group's tutor) freeze the
whole group's current grades as a snapshot identified by its date (no name).
There SHALL be at most one snapshot per (group, date): saving again on the same
date SHALL overwrite that day's snapshot. A snapshot SHALL be a self-contained
historical copy — for every graded (student × competency) at that moment it
SHALL store the grade, the weight, the catalog competency identity, and the
frozen competency name — so it renders correctly even if a competency is later
renamed, re-weighted, or removed from the group. Creating a snapshot SHALL
require `requireGroupWrite`.

#### Scenario: A writer saves the current evaluation as a snapshot
- **WHEN** a group writer saves the current evaluation
- **THEN** the system stores a snapshot for today capturing each graded
  (student × competency) with its grade, weight, competency identity and name

#### Scenario: Saving again the same day overwrites that day's snapshot
- **WHEN** a group writer saves again on a date that already has a snapshot
- **THEN** the system replaces that day's snapshot rather than creating a second
  one for the same date

#### Scenario: An observer cannot create a snapshot
- **WHEN** an observer of the group attempts to save a snapshot
- **THEN** the system denies the request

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

### Requirement: Restoring overwrites current grades and weights
The system SHALL let a group writer (`requireGroupWrite`) restore a snapshot,
which SHALL overwrite the group's current grades **and** the group's current
competency weights with the snapshot's grades and weights, returning the group's
evaluation to the frozen state. Restore SHALL require an in-app confirmation that
advises snapshotting the current state first so nothing is lost. After a restore,
the group's grades and weights SHALL match the snapshot's.

#### Scenario: Restoring overwrites the current grades and weights
- **WHEN** a group writer confirms restoring a snapshot whose competencies match
  the group's current competencies
- **THEN** the system replaces the group's current grades with the snapshot's
  grades and sets the group's competency weights to the snapshot's weights, so
  both match the snapshot

#### Scenario: Restore advises snapshotting first
- **WHEN** a writer initiates a restore
- **THEN** an in-app confirmation is shown advising to snapshot the current state
  first, and the restore proceeds only if the writer confirms

#### Scenario: An observer cannot restore a snapshot
- **WHEN** an observer attempts to restore a snapshot
- **THEN** the system denies the request

### Requirement: Restore is blocked unless the group's competencies match the snapshot's
The system SHALL determine whether a group's current key competencies match a
snapshot's by **competency identity** (the catalog `competency_id`), not by name.
The system SHALL reject restoring a snapshot when the group's current set of
competencies does not match the snapshot's set; in that case, instead of
restoring, the system SHALL make available which competencies the snapshot holds
(by their frozen names) and SHALL indicate that it cannot be restored until the
group's competencies match again. A snapshot whose stored competency identity has
been lost (its catalog competency was deleted) SHALL be treated as not matching.

#### Scenario: Restoring a mismatched snapshot is blocked with an explanation
- **WHEN** a writer attempts to restore a snapshot whose competencies differ from
  the group's current competencies
- **THEN** the system does not restore, returns a readable Catalan reason, and the
  snapshot's competencies are shown so the writer knows what must match

#### Scenario: Matching is by identity, not name
- **WHEN** a snapshot's competencies are the same catalog competencies currently
  assigned to the group, even if one was renamed since
- **THEN** the system considers them a match and allows the restore

#### Scenario: A deleted competency keeps a snapshot unrestorable
- **WHEN** a snapshot references a competency that has since been deleted from the
  catalog
- **THEN** the snapshot does not match any current group set and restore stays
  blocked, while the frozen competency name is still shown

### Requirement: Snapshots are isolated per group and cascade on deletion
The system SHALL scope every snapshot operation by the group in the request, so a
snapshot (or a student within one) that does not belong to that group is treated
as not found. Deleting a group SHALL delete its snapshots, and deleting a student
SHALL delete that student's snapshot rows, leaving no orphaned snapshot data.

#### Scenario: Accessing a snapshot through the wrong group is not found
- **WHEN** a request references a snapshot under a group that is not the
  snapshot's group
- **THEN** the system responds as if the snapshot does not exist (not found)

#### Scenario: Deleting a group removes its snapshots
- **WHEN** a group with snapshots is deleted
- **THEN** the system deletes the group's snapshots and their rows, leaving no
  orphans

#### Scenario: Deleting a student removes its snapshot rows
- **WHEN** a student with snapshot grades is deleted
- **THEN** the system removes that student's snapshot rows

### Requirement: A group writer can delete a snapshot, with confirmation
The system SHALL let a group writer (the admin or the group's tutor) delete a
snapshot from the group's history, gated by `requireGroupWrite`. Deleting
SHALL require an in-app confirmation that names the snapshot's date; the
snapshot SHALL be deleted only when the writer confirms — never on the bare
delete action. A snapshot that does not belong to the group in the request
SHALL be treated as not found. Deleting a snapshot SHALL remove its stored
grade rows, leaving no orphaned data. Observers SHALL NOT be able to delete a
snapshot.

#### Scenario: A writer deletes a snapshot after confirming
- **WHEN** a group writer confirms deleting a snapshot from the history
- **THEN** the system deletes the snapshot and it no longer appears in the
  group's snapshot history

#### Scenario: Declining the confirmation deletes nothing
- **WHEN** a group writer opens the delete confirmation for a snapshot but
  does not confirm
- **THEN** the system deletes nothing and the snapshot remains in the history

#### Scenario: An observer cannot delete a snapshot
- **WHEN** an observer of the group attempts to delete a snapshot
- **THEN** the system denies the request

#### Scenario: Deleting through the wrong group is not found
- **WHEN** a request targets a snapshot under a group that is not the
  snapshot's group
- **THEN** the system responds as if the snapshot does not exist (not found)

#### Scenario: Deleting a snapshot removes its stored grade rows
- **WHEN** a snapshot with stored grade rows is deleted
- **THEN** its stored grade rows are removed along with it, leaving no
  orphaned rows
