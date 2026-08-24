# student-import

## Purpose

Lets a group's admin or tutor bulk-add students to a group by uploading an
iEduca roster export, instead of creating each student one by one.

## Requirements

### Requirement: Import action requires group-write access
The system SHALL offer an "Importa alumnes" action on a group's Alumnes tab
only to a session with write access to that group — the admin or the
group's tutor (`requireGroupWrite`). Observers and sessions with no role on
the group SHALL NOT see or be able to invoke the action. Imported students
SHALL be added to the group the action was invoked on.

#### Scenario: Admin or tutor can import students into a group
- **WHEN** the admin or the group's tutor uploads a valid iEduca roster file
  via the import action on that group
- **THEN** the system processes the file and adds eligible students to that
  group

#### Scenario: An observer cannot import students
- **WHEN** an observer of the group, or a session with no role on the group,
  attempts to invoke the import action
- **THEN** the system denies the request

### Requirement: The iEduca export is parsed as an HTML table, not a binary spreadsheet
The system SHALL treat the uploaded file's content as an HTML document
containing a table, regardless of its `.xls` file extension, and SHALL NOT
attempt to parse it as a binary Excel (OOXML/BIFF) file.

#### Scenario: A .xls-named HTML file is accepted
- **WHEN** a group writer uploads a file named with a `.xls` extension whose
  actual content is an HTML table in the iEduca export format
- **THEN** the system parses it as HTML and proceeds with the import

### Requirement: Header row is located by column name
The system SHALL locate the header row of the uploaded table by scanning for
cells whose trimmed text matches `Nom complet` and `Correu electrònic`
exactly, regardless of their position or the presence of other columns,
which SHALL be ignored. The system SHALL NOT assume any fixed column order.

#### Scenario: Header found regardless of column order or extra columns
- **WHEN** the uploaded table's header row contains `Nom complet` and
  `Correu electrònic` among other, unrelated columns, in any order
- **THEN** the system locates both required columns by name and ignores the
  other columns

#### Scenario: Missing expected header is rejected
- **WHEN** the uploaded file's table has no row containing both
  `Nom complet` and `Correu electrònic` cells
- **THEN** the system rejects the file with a clear, readable Catalan
  message and imports nothing

### Requirement: Full name is split into first and last name
The system SHALL parse each data row's `Nom complet` cell as
`"Cognoms , Nom"` (a space before the comma): splitting on the first comma
and trimming both sides, where the part before the comma becomes the
student's `last_name` and the part after becomes the `first_name`.

#### Scenario: A standard full-name cell is split correctly
- **WHEN** a data row's `Nom complet` cell reads
  `"Abreu Sosa , Aarón"`
- **THEN** the system sets `last_name` to `"Abreu Sosa"` and `first_name` to
  `"Aarón"`

### Requirement: Email is read directly, and may be empty
The system SHALL read each data row's `Correu electrònic` cell (trimmed) as
the student's `email`. The cell MAY be empty, in which case the student is
created with no email.

#### Scenario: An empty email cell results in a student with no email
- **WHEN** a data row's `Correu electrònic` cell is empty
- **THEN** the system creates that student with `email` unset rather than
  rejecting the row

### Requirement: Import is add-only and never overwrites or deletes
The system SHALL only insert new student rows from an import; it SHALL NOT
update or delete any existing student, whether or not their data appears in
the uploaded file. For each parsed data row with a non-empty email, if a
student with that same email already exists in the target group, the system
SHALL skip that row (no insert, no update) rather than modifying the
existing student. Rows with an empty email are never treated as duplicates
of each other and are always inserted (subject to other validation).

#### Scenario: A row whose email already exists in the group is skipped
- **WHEN** an uploaded row's `Correu electrònic` matches the email of a
  student already present in the target group
- **THEN** the system does not insert a new student and does not modify the
  existing one

#### Scenario: A row with a new email is inserted
- **WHEN** an uploaded row's `Correu electrònic` does not match any existing
  student's email in the target group
- **THEN** the system inserts a new student in that group with the parsed
  name and email

#### Scenario: Two uploaded rows share the same new email
- **WHEN** two rows within the same uploaded file have the same
  `Correu electrònic`, which does not yet exist in the group
- **THEN** the system inserts a student for the first such row and skips the
  second as a duplicate

#### Scenario: Import never deletes existing students
- **WHEN** a group writer imports a file that omits students already present
  in the group
- **THEN** the system leaves those existing students untouched; deletion
  remains a separate, manual action

### Requirement: Import produces a single Catalan summary
The system SHALL, after processing an uploaded file, report a single summary
in Catalan stating: the number of students added, the number of rows skipped
because their email already existed in the group, and the number of rows
ignored due to invalid or missing required data (e.g. an unparseable or
missing name). A row counted as ignored SHALL NOT also be counted as added
or skipped.

#### Scenario: Summary reflects added, skipped, and ignored counts
- **WHEN** an import processes a file with some rows that are new, some that
  duplicate an existing email, and some missing a required name
- **THEN** the system reports one Catalan summary with accurate counts for
  each of the three categories

### Requirement: A row missing a required name is ignored, not fatal to the import
The system SHALL, for a data row where the `Nom complet` cell is empty or
does not yield a usable first and last name after splitting, skip only that
row (counted as ignored) and continue processing the remaining rows, rather
than aborting the entire import.

#### Scenario: One malformed row does not block the rest of the import
- **WHEN** an uploaded file has one row with an empty or unparseable
  `Nom complet` cell among otherwise valid rows
- **THEN** the system imports the valid rows, counts the malformed row as
  ignored, and does not abort the import
