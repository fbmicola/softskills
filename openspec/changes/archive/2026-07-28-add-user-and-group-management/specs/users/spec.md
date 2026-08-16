## ADDED Requirements

### Requirement: Admin can create, edit, and delete users
The system SHALL allow an admin (and only an admin) to create a user
(first name, last name, email, `login_method`, `is_admin`), edit an
existing user's first name, last name, email, `is_admin`, and
`login_method`, and delete a user. There SHALL be no public, non-admin path
to create a user. Creating a `local` user SHALL require providing an
initial password in the same operation (hashed before storage); creating a
`google` user SHALL NOT accept or store any password. The delete action
SHALL be reachable directly from the users list (not only from an
individual user's edit screen), and SHALL require the admin to confirm the
action before it is carried out. Every rejected create, edit, or delete
request SHALL surface a single, human-readable message describing what
went wrong — never a raw validation object or structured error payload.

#### Scenario: Admin creates a user
- **WHEN** an admin submits a valid new user (first name, last name, unique
  email, `login_method`, `is_admin`)
- **THEN** the system creates the `users` row

#### Scenario: Admin creates a user with a duplicate email
- **WHEN** an admin submits a new user whose email already exists
- **THEN** the system rejects the creation with a clear, readable message
  (e.g. that the email is already in use), not a raw error object

#### Scenario: Editing a user's email to a duplicate is rejected
- **WHEN** an admin changes a user's email to one that already belongs to
  another user
- **THEN** the system rejects the change with a clear, readable message

#### Scenario: Non-admin cannot create, edit, or delete a user
- **WHEN** a non-admin session attempts to create, edit, or delete a user
- **THEN** the system denies the request

#### Scenario: Deleting a user from the list requires confirmation
- **WHEN** an admin clicks delete on a user directly from the users list
- **THEN** the system asks for confirmation before deleting, and only
  proceeds if the admin confirms

#### Scenario: A validation failure never renders as a raw object
- **WHEN** an admin submits invalid input (e.g. a password shorter than the
  minimum length) when creating or editing a user
- **THEN** the system rejects the request with a single plain-text message
  describing the problem, and the admin form displays that same plain-text
  message rather than an object or empty error

### Requirement: Switching login method keeps the password field consistent
When an admin edits a user's `login_method`, the system SHALL keep
`password_hash` consistent with the invariant that only `local` users have
one: switching to `google` SHALL clear `password_hash`; switching to
`local` SHALL require a password to be set (via the password set/reset
operation) if one is not already present.

#### Scenario: Switching a user from local to google clears the password
- **WHEN** an admin changes a user's `login_method` from `local` to
  `google`
- **THEN** the system clears that user's `password_hash` to null

#### Scenario: Switching a user from google to local requires a password
- **WHEN** an admin changes a user's `login_method` from `google` to
  `local` without setting a password
- **THEN** the system rejects the change until a password is set

### Requirement: Admin sets or resets a local user's password
The system SHALL allow an admin to set a new password for a `local` user
(at creation, and any time afterward as a reset). The password SHALL be
hashed (argon2 or bcrypt) before storage; the system SHALL never store or
log the plaintext password. This operation SHALL be rejected for `google`
users.

#### Scenario: Admin sets an initial password for a new local user
- **WHEN** an admin creates a `local` user and provides an initial password
- **THEN** the system stores only the hashed password

#### Scenario: Admin resets an existing local user's password
- **WHEN** an admin submits a new password for an existing `local` user
- **THEN** the system replaces the stored hash with the hash of the new
  password

#### Scenario: Setting a password for a google user is rejected
- **WHEN** an admin attempts to set a password for a user whose
  `login_method` is `google`
- **THEN** the system rejects the request

#### Scenario: Creating a local user without an initial password is rejected
- **WHEN** an admin attempts to create a user with `login_method = 'local'`
  without providing an initial password
- **THEN** the system rejects the creation and no user row is created

### Requirement: Deleting a user is blocked while they are a group's tutor
The system SHALL reject deleting a user who is the `tutor_id` of any group;
the admin SHALL reassign that group's tutor first. Once a user is not the
tutor of any group, deleting them SHALL cascade-remove their
`group_observers` rows and their `user_preferences` row. When the deletion
is blocked, the system SHALL surface a clear, human-readable message
explaining that the user tutors a group and must be reassigned before they
can be deleted.

#### Scenario: Deleting a user who tutors a group is blocked
- **WHEN** an admin attempts to delete a user who is the tutor of at least
  one group
- **THEN** the system rejects the deletion

#### Scenario: The blocked-deletion message explains why
- **WHEN** an admin attempts to delete (from the users list or the user's
  edit screen) a user who is the tutor of at least one group
- **THEN** the system shows a message stating that the user is a group's
  tutor and must be reassigned first, rather than a generic or unreadable
  error

#### Scenario: Deleting a non-tutor user cascades their related rows
- **WHEN** an admin deletes a user who is not the tutor of any group
- **THEN** the system removes the user along with any `group_observers`
  rows and the `user_preferences` row belonging to them

#### Scenario: Deleting a user who was only an observer succeeds
- **WHEN** an admin deletes a user whose only group role is being an
  observer of one or more groups
- **THEN** the system deletes the user and their observer rows, without
  affecting the groups themselves
