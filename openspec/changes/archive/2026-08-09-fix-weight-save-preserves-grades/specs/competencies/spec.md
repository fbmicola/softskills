## MODIFIED Requirements

### Requirement: A group's competencies are edited and saved as one atomic set
The system SHALL edit and persist a group's competencies as a single whole set
in one atomic operation — the writer submits the complete desired set (every
competency and its weight), and the system validates the total once and writes
the entire set transactionally, so adding, removing, and re-weighting happen
together. The system SHALL NOT expose per-competency add/remove/re-weight writes
that could leave the group transiently not summing to 100. If the submitted set
is invalid, the group's previously stored assignment SHALL remain unchanged.
Persisting the set SHALL **preserve the grades of the competencies that remain**
in the group: a competency present both before and after the save keeps its
grades (re-weighting alone SHALL NOT delete any grade). Only the grades of a
competency that is **removed** from the set SHALL be deleted.

#### Scenario: Adding a competency to a balanced group is done in one save
- **WHEN** a group already has competencies summing to 100 and a writer adds
  another competency and re-distributes the weights so the new set still sums to
  100, saving the whole set at once
- **THEN** the system replaces the group's assignment with the new set

#### Scenario: An invalid submitted set does not partially apply
- **WHEN** a writer submits a set that fails validation (e.g. sum ≠ 100)
- **THEN** the system applies none of it and the group's prior assignment is
  preserved

#### Scenario: Removing a competency happens by submitting a new balanced set
- **WHEN** a writer removes a competency by submitting a new set that omits it
  and whose remaining weights sum to 100
- **THEN** the system stores the new set without the removed competency

#### Scenario: Re-weighting preserves all grades
- **WHEN** a writer changes only the weights of a group's competencies (adding
  and removing none) and saves the set
- **THEN** the group's grades are all preserved — no grade is deleted

#### Scenario: Removing a competency deletes only its grades
- **WHEN** a writer saves a set that omits one competency but keeps the others
- **THEN** the removed competency's grades are deleted and every remaining
  competency keeps its grades

#### Scenario: Adding a competency preserves existing grades
- **WHEN** a writer adds a competency to the set and saves
- **THEN** the grades of the competencies that were already present are preserved
