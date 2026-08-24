# user-import

## Purpose

Lets an admin bulk-create user accounts by uploading an iEduca export,
instead of creating each user one by one.

## Requirements

### Requirement: Import action requires admin access
The system SHALL offer an "Importa des d'ieduca" action on the users
management screen only to an admin session (`requireAdmin`). Any other
session SHALL NOT see or be able to invoke the action.

#### Scenario: Admin can import users
- **WHEN** an admin uploads a valid CSV file via the import action
- **THEN** the system processes the file and creates eligible users

#### Scenario: A non-admin cannot import users
- **WHEN** a session that is not admin attempts to invoke the import action
  or call its endpoint directly
- **THEN** the system denies the request and creates no user

### Requirement: The file is parsed as CSV with automatic delimiter detection
The system SHALL read the uploaded file as UTF-8 text and parse it with a
real CSV parser that respects quoted fields (a field may be wrapped in `"`
and contain the delimiter or a literal `"` escaped as `""`). The system
SHALL detect whether the file uses comma or semicolon as its delimiter
automatically, so both a CSV re-saved from Google Sheets (typically
comma-delimited) and iEduca's raw export (typically semicolon-delimited)
are accepted unmodified.

#### Scenario: A comma-delimited file is parsed correctly
- **WHEN** an uploaded CSV uses commas as the field delimiter
- **THEN** the system parses it correctly without manual configuration

#### Scenario: A semicolon-delimited file is parsed correctly
- **WHEN** an uploaded CSV uses semicolons as the field delimiter
- **THEN** the system parses it correctly without manual configuration

#### Scenario: A quoted field containing the delimiter is read as one value
- **WHEN** an uploaded CSV row contains a quoted field such as
  `"C/ Mineta, 9"` in a comma-delimited file
- **THEN** the system reads that field as the single value `C/ Mineta, 9`,
  not as two separate fields

### Requirement: Common double-encoding mojibake is defensively repaired
The system SHALL apply a best-effort repair of common double-encoding
mojibake patterns (e.g. `Ã©` → `é`, `Ã³` → `ó`, `Ã±` → `ñ`) to the file's
decoded text before parsing. If, after repair, text that still looks like
unrepaired mojibake remains in any parsed row, the system SHALL include an
encoding warning in the import summary rather than silently presenting
possibly-corrupted names.

#### Scenario: Common mojibake is repaired before import
- **WHEN** an uploaded file's decoded text contains a common double-encoding
  pattern such as `Ã©`
- **THEN** the system repairs it to the correct character before using that
  text for a user's name

#### Scenario: Remaining suspicious encoding triggers a summary warning
- **WHEN** text that still looks like unrepaired mojibake remains after the
  repair pass
- **THEN** the import summary includes a warning about possible encoding
  issues, without blocking the import

### Requirement: Only the first four columns are used
The system SHALL read each data row's first four columns as, in order,
First Name, Last Name, Email Address, and Password, and SHALL ignore any
further columns in the file.

#### Scenario: Extra columns beyond the first four are ignored
- **WHEN** an uploaded file has more than four columns per row
- **THEN** the system uses only the first four and ignores the rest without
  error

### Requirement: A single import mode applies to the whole file
The system SHALL require the admin to choose one mode — "Importa com a
usuaris locals" or "Importa com a usuaris de Google" — for the entire
uploaded file; there is no per-row mode. In Google mode, every created
user's `login_method` SHALL be `google` with `password_hash` set to `NULL`,
and the Password column SHALL be ignored entirely. In Local mode, every
created user's `login_method` SHALL be `local`, and the Password column
SHALL be read in cleartext and hashed before being stored — the cleartext
value SHALL NEVER be persisted.

#### Scenario: Google mode ignores the Password column
- **WHEN** an admin imports a file in Google mode
- **THEN** every created user has `login_method = google`,
  `password_hash = NULL`, and the file's Password column values are not used

#### Scenario: Local mode hashes the password before storing it
- **WHEN** an admin imports a file in Local mode with a row that has a
  Password value
- **THEN** the created user has `login_method = local` and a
  `password_hash` derived by hashing that value — the cleartext password is
  never written to the database

#### Scenario: A local-mode row with an empty password is skipped
- **WHEN** an admin imports a file in Local mode and a row's Password column
  is empty
- **THEN** the system does not create a user for that row and reports it as
  skipped with the reason "falta contrasenya"

### Requirement: Import is add-only and never overwrites or deletes
The system SHALL only insert new user rows from an import; it SHALL NOT
update or delete any existing user, whether or not their data appears in the
uploaded file. For each parsed row, if a user with that same email already
exists in the database, the system SHALL skip that row rather than modifying
the existing user. Two rows within the same file sharing the same email
SHALL also be deduplicated: the first is created, later ones are skipped.

#### Scenario: A row whose email already exists in the database is skipped
- **WHEN** an uploaded row's Email Address matches an existing user's email
- **THEN** the system does not create a new user and does not modify the
  existing one

#### Scenario: Two rows in the same file share the same new email
- **WHEN** two rows within the same uploaded file have the same Email
  Address, which does not yet exist in the database
- **THEN** the system creates a user for the first such row and skips the
  second as a duplicate

#### Scenario: Import never deletes or updates existing users
- **WHEN** an admin imports a file that omits users already present in the
  database, or that includes a row matching an existing user's email
- **THEN** the system leaves every existing user's data untouched

### Requirement: A row with missing required data or a malformed email is skipped
The system SHALL skip, rather than create, any row whose First Name, Last
Name, or Email Address is empty, or whose Email Address is not a
well-formed email address. Skipping one such row SHALL NOT abort the import
of the remaining rows.

#### Scenario: A row missing a required field is skipped
- **WHEN** an uploaded row has an empty First Name, Last Name, or Email
  Address
- **THEN** the system does not create a user for that row and continues
  processing the remaining rows

#### Scenario: A row with a malformed email is skipped
- **WHEN** an uploaded row's Email Address is not a well-formed email
  address
- **THEN** the system does not create a user for that row and continues
  processing the remaining rows

### Requirement: Import produces a single, clearly visible Catalan summary
The system SHALL, after processing an uploaded file, report a single summary
in Catalan stating the number of users created and the number of rows
skipped, each skipped row's reason (duplicate email, missing required
field, malformed email, or missing password in Local mode), and — when
applicable — the encoding warning. A row counted as skipped SHALL NOT also
be counted as created. The summary SHALL be rendered prominently (not as
plain, easily-missed text) so it stands out after what may be a long-running
import. While the import request is in flight, the UI SHALL show a clear
progress indication (the submit action reflects that it is working, e.g. a
"Important…" label, and the dialog SHALL NOT be closable) so the admin knows
the file — which may take a while for a large roster — is still being
processed rather than appearing stuck.

#### Scenario: Summary reflects created and skipped counts with reasons
- **WHEN** an import processes a file with some rows that are new, some
  that duplicate an existing email, and some missing required data
- **THEN** the system reports one Catalan summary with accurate counts and
  reasons for each category

#### Scenario: The completed summary is prominently displayed
- **WHEN** an import finishes processing
- **THEN** the summary is shown in a visually prominent way, not a plain
  line of text easy to overlook

#### Scenario: The UI shows progress while an import is in flight
- **WHEN** an admin has submitted a file and the import is still processing
- **THEN** the submit action shows it is working (e.g. an "Important…"
  label) and the import dialog cannot be closed until the request completes

### Requirement: Uploaded passwords are never persisted in cleartext or stored as a file
The system SHALL process the uploaded file entirely in memory for the
duration of the request and SHALL NOT persist the uploaded file, or any
cleartext password it contains, anywhere — not to disk, not to a log, and
not to any database column. Only the hashed password (Local mode) or no
password at all (Google mode) is ever stored.

#### Scenario: The uploaded file is not retained after the request
- **WHEN** an import request completes, successfully or not
- **THEN** no copy of the uploaded file or any cleartext password from it
  remains accessible anywhere in the system
