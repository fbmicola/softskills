# users Specification

## Purpose

Stores every person who can sign in — local or Google, admin or not — as a
single row in a `users` table, which is the sole identity source the rest of
the system (auth, groups) builds on. Also seeds a bootstrap admin from
environment variables so the system is usable before any admin creates
further users.

## Requirements

### Requirement: Single users table as the sole identity source
The system SHALL store every person who can sign in as a row in a single
`users` table, with fields: `id`, `email` (unique), `first_name`,
`last_name`, `login_method` (`local` | `google`), `password_hash`
(nullable, populated only for `local` users), and `is_admin` (boolean).
Login method and permissions SHALL be independent: a user's `login_method`
SHALL NOT determine or constrain their `is_admin` value or any per-group
role.

#### Scenario: A local user has a password hash and no Google-only constraint
- **WHEN** a user is created with `login_method = 'local'`
- **THEN** the row SHALL have a non-null `password_hash` and MAY have
  `is_admin` set to either `true` or `false`

#### Scenario: A Google user has no password hash
- **WHEN** a user is created with `login_method = 'google'`
- **THEN** the row's `password_hash` SHALL be null

#### Scenario: Email uniqueness is enforced
- **WHEN** an attempt is made to create a second `users` row with an email
  that already exists
- **THEN** the system rejects the creation

### Requirement: Bootstrap admin seeded from environment
The system SHALL seed exactly one admin user from environment variables on
startup if no matching row exists yet, so the system is usable before any
admin creates further users. This bootstrap mechanism SHALL be idempotent
(safe to run on every startup without duplicating the row).

#### Scenario: Bootstrap admin is created on first run
- **WHEN** the system starts and no `users` row exists for the
  environment-configured bootstrap admin email
- **THEN** the system creates a `users` row for that email with
  `is_admin = true` and `login_method = 'local'`

#### Scenario: Bootstrap is idempotent
- **WHEN** the system starts and a `users` row already exists for the
  environment-configured bootstrap admin email
- **THEN** the system does not create a duplicate or alter the existing row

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

### Requirement: Admin can bulk-delete users, excluding tutors and themselves
The users management screen SHALL let an admin select an arbitrary set of
users (via the shared `DataTable` selection support) and delete all of them
in one action, `POST /api/admin/users/bulk-delete` with body
`{ userIds: string[] }`, restricted to admin sessions (`requireAdmin`). The
operation SHALL be best-effort: for each selected user, the system SHALL
skip (not delete) and report — rather than abort the whole request — two
cases, checked in this order: (1) the acting admin has included themselves
in the selection, reported with the reason "no et pots esborrar a tu
mateix"; (2) the user is the tutor of at least one group, reported with the
same reason as the existing single-user delete block ("és tutor d'un
grup..."). Every other selected user SHALL be deleted, cascading their
`group_observers` and `user_preferences` rows exactly as the existing
single-user delete does. The system SHALL return a summary stating how many
users were deleted and, for each skipped user, the reason.

#### Scenario: Selected tutors are skipped and reported, the rest are deleted
- **WHEN** an admin selects a set of users that includes one who tutors a
  group, and confirms the bulk delete
- **THEN** the system deletes every selected user except the tutor, and
  reports the tutor as skipped with the reason that they tutor a group

#### Scenario: The admin including themselves is skipped and reported
- **WHEN** an admin's selection includes their own account, and they
  confirm the bulk delete
- **THEN** the system does not delete the admin's own account, reports it
  as skipped with the reason that they cannot delete themselves, and
  proceeds to delete the rest of the valid selection

#### Scenario: An admin who is also a tutor is reported under the self reason
- **WHEN** an admin selects themselves and they are also the tutor of a
  group
- **THEN** the system reports them as skipped for the self-exclusion
  reason, not the tutor reason

#### Scenario: A fully valid selection is entirely deleted
- **WHEN** an admin selects a set of users, none of whom is a group's tutor
  or the acting admin, and confirms the bulk delete
- **THEN** the system deletes every selected user and reports zero skipped

#### Scenario: A non-admin cannot bulk-delete users
- **WHEN** a session that is not admin attempts to call the bulk-delete
  endpoint
- **THEN** the system denies the request and deletes no user

#### Scenario: The users list offers bulk selection and delete
- **WHEN** an admin selects one or more rows on the users management screen
- **THEN** a bulk-actions bar appears offering "Esborrar" with the selected
  count, and confirming it (via an in-app confirmation dialog, never a
  native browser popup, that states tutors and the admin's own account will
  be excluded) triggers the bulk delete, clears the selection, and refreshes
  the list on success

### Requirement: User has an optional teacher code
The system SHALL support an optional `codi_docent` on each user: a nullable
text value that, when present, MUST be unique across all users. Multiple
users MAY have no `codi_docent`. An admin MAY set, change, or clear a
user's `codi_docent` when creating or editing the user. A rejected save due
to a duplicate `codi_docent` SHALL surface a clear, human-readable message,
never a raw error object.

#### Scenario: Admin sets a teacher code on a user
- **WHEN** an admin creates or edits a user and provides a `codi_docent`
  that no other user has
- **THEN** the system stores that `codi_docent` on the user

#### Scenario: Duplicate teacher code is rejected
- **WHEN** an admin sets a user's `codi_docent` to a value that already
  belongs to another user
- **THEN** the system rejects the save with a clear, readable message

#### Scenario: Multiple users without a teacher code are allowed
- **WHEN** two or more users are saved with no `codi_docent`
- **THEN** the system accepts them; the uniqueness rule applies only to
  non-null values

#### Scenario: Admin clears a user's teacher code
- **WHEN** an admin edits a user and removes its `codi_docent`
- **THEN** the system stores a null `codi_docent` for that user

### Requirement: User management screen uses the shared data-management pattern
The users admin screen SHALL present users in a searchable data table
following the shared data-management pattern: a keyword search box pinned
at the top that filters rows live as the admin types (client-side), a
header row per column, hairline row separators, and an alternating row tint
derived from the accent token (re-theming with the user's accent, never a
hardcoded stripe). Creating and editing a user SHALL happen in a modal
dialog overlaid on the same list — never a navigation to a separate page —
with a clear cancel / X that closes without saving. Deleting a user SHALL be
confirmed via an in-app confirmation dialog built from the design system
(NOT a native browser `confirm` popup); when a deletion is blocked, the
reason SHALL be shown in-app. The screen SHALL be usable from phone width up
to desktop: on narrow (mobile) viewports the table SHALL collapse into a
stacked card/list layout — one card per row, each column shown as a label +
value pair with the row action icon buttons — instead of requiring horizontal
scroll, while at `md` and up it renders the normal table; the dialogs SHALL fit
the viewport (scrolling if tall). Row actions SHALL be icon buttons using the
same icon set as the sidebar — never text labels — each carrying an accessible
label (`aria-label` / tooltip); the delete action SHALL use the danger colour.

#### Scenario: Live keyword search filters the list
- **WHEN** an admin types a keyword into the search box above the users
  table
- **THEN** the table filters to the matching rows as they type, without a
  page reload

#### Scenario: Creating a user happens in a modal over the list
- **WHEN** an admin starts creating a new user
- **THEN** a modal dialog opens over the list (no navigation to another
  page), and cancelling or closing it via cancel / X / Escape / backdrop
  discards the entry without saving

#### Scenario: Editing a user happens in a modal over the list
- **WHEN** an admin edits an existing user from the list
- **THEN** a modal dialog opens pre-filled with that user's values, over the
  same list

#### Scenario: Deletion is confirmed via an in-app dialog
- **WHEN** an admin deletes a user from the list
- **THEN** an in-app design-system confirmation dialog is shown (not a
  browser popup), and the deletion proceeds only if the admin confirms

#### Scenario: A blocked deletion shows the reason in-app
- **WHEN** an admin confirms deleting a user who is the tutor of a group
- **THEN** the system blocks the deletion and shows the reason (that the
  user is a group's tutor and must be reassigned first) in-app, as readable
  text rather than a raw error object

#### Scenario: Row actions are icon buttons with accessible labels
- **WHEN** an admin views a user row
- **THEN** the edit and delete actions are icon buttons (no text labels),
  each with an `aria-label` / tooltip, and the delete action uses the danger
  colour

#### Scenario: The table collapses into cards on a narrow viewport
- **WHEN** an admin views the users screen on a narrow (mobile-width) screen
- **THEN** the table collapses into a stacked card/list layout — one card per
  user, showing each column as a label + value pair vertically with the edit
  and delete actions as icon buttons — without requiring horizontal scroll, and
  any open dialog fits the viewport

#### Scenario: The full table renders at md and up
- **WHEN** an admin views the users screen at `md` width or wider
- **THEN** the users are shown in the normal data table with a header row per
  column and the row action icons in an actions column
