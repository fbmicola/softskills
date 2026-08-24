## ADDED Requirements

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
