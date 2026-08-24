# evaluation-backup Specification

## Purpose

Let an admin download a single `.zip` file with every group's Avaluació
`.xlsx` export, reusing `evaluation-export` unchanged for each group. This
gives admins a one-click, system-wide backup of all grading data without
having to export each group individually.

## Requirements

### Requirement: Admin-only system-wide evaluation backup download
The system SHALL provide a way for an admin user to download a single `.zip` file
containing one `.xlsx` Avaluació export per group in the system, reusing the
existing per-group evaluation export unchanged. This action SHALL be restricted to
admin users; non-admin users (including group tutors and observers) SHALL NOT be
able to trigger or access it, regardless of which groups they tutor or observe.

#### Scenario: Admin downloads the backup
- **WHEN** an authenticated admin requests the evaluation backup
- **THEN** the system returns a `.zip` file containing one `.xlsx` file per group
  that exists in the system, each xlsx identical in content to what
  `evaluation-export` would produce for that group individually

#### Scenario: Non-admin is denied
- **WHEN** an authenticated non-admin user (tutor, observer, or a user with no
  group roles) requests the evaluation backup
- **THEN** the system rejects the request with an authorization error and does not
  generate or return any file

#### Scenario: Unauthenticated request is denied
- **WHEN** a request to the evaluation backup endpoint has no valid session
- **THEN** the system rejects the request and does not generate or return any file

### Requirement: Backup zip file and entry naming
The returned `.zip` file SHALL be named `backup-avaluacions-[data].zip` where
`[data]` is the current date. Each entry inside the zip SHALL use the same
filename that `evaluation-export` already produces for that group
(`avaluacio-[codi-grup]-[data].xlsx`, sanitized code with id fallback). If two
groups would otherwise produce the same entry name, the system SHALL make the
colliding entry names unique rather than overwrite one file with another.

#### Scenario: Entry names match individual export filenames
- **WHEN** the backup is generated for a group whose individual export filename
  would be `avaluacio-1r-eso-a-2026-08-17.xlsx`
- **THEN** the zip contains an entry with that same filename

#### Scenario: Colliding entry names are disambiguated
- **WHEN** two groups in the system would produce the same sanitized export
  filename
- **THEN** the zip contains both groups' xlsx files under distinct entry names,
  and neither file is dropped or silently overwritten

### Requirement: Backup covers every group, including edge cases
The backup SHALL include every group in the system at generation time, regardless
of whether the group has any grades entered. A group with no grades SHALL still
produce its xlsx entry, containing only the header row, consistent with how
`evaluation-export` behaves for that same group today. If the system has no groups
at all, the backup SHALL still succeed and return a valid, empty `.zip` file rather
than an error.

#### Scenario: Group with no grades is included
- **WHEN** the backup is generated and one of the groups has no grades entered for
  any student
- **THEN** the zip contains that group's xlsx entry with only the header row, and
  the overall backup request still succeeds

#### Scenario: No groups in the system
- **WHEN** the backup is generated and the system has zero groups
- **THEN** the system returns a valid, empty `.zip` file with a `200` response
  rather than an error
