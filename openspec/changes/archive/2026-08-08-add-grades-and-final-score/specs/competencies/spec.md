## ADDED Requirements

### Requirement: Editing weights when grades exist warns before applying
The system SHALL warn the writer before applying a change to a group's competency
weights when that group already has grades, stating that it will change the whole
group's final scores, and SHALL apply the change only if the writer confirms.
When the group has no grades, no warning is required. The warning is an in-app
design-system confirmation (not a native browser popup), and the underlying
atomic set-save is otherwise unchanged.

#### Scenario: Saving weights with existing grades warns first
- **WHEN** a writer saves a change to a group's weights and the group already has
  grades
- **THEN** the system warns that this changes the whole group's final scores and
  applies the change only after the writer confirms

#### Scenario: Saving weights with no grades does not warn
- **WHEN** a writer saves a group's weights and the group has no grades
- **THEN** the change is applied without a final-scores warning
