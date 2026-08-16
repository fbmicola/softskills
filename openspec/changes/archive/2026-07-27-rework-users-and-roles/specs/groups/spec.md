## ADDED Requirements

### Requirement: Every group has exactly one tutor
The system SHALL store each group with a required, non-unique `tutor_id`
foreign key referencing `users`. Every group SHALL have exactly one tutor at
all times (the field SHALL NOT be nullable). A single user MAY be the tutor
of several groups simultaneously.

#### Scenario: A group cannot be created without a tutor
- **WHEN** an attempt is made to create a group without specifying a
  `tutor_id`
- **THEN** the system rejects the creation

#### Scenario: A user can tutor multiple groups
- **WHEN** a user is already the tutor of one group
- **THEN** that same user MAY be set as the tutor of another, different
  group without restriction

### Requirement: A group may have many observers, a user may observe many groups
The system SHALL model the observer role as a many-to-many relationship via
a `group_observers` table (`group_id`, `user_id`). A group MAY have zero or
many observers; a user MAY observe zero or many groups. The same user MAY
simultaneously be the tutor of one group and an observer of a different
group.

#### Scenario: A group has multiple observers
- **WHEN** two different users are each added as an observer of the same
  group
- **THEN** both `group_observers` rows exist and both users are observers
  of that group

#### Scenario: A user observes multiple groups
- **WHEN** a user is added as an observer of two different groups
- **THEN** both `group_observers` rows exist and that user observes both
  groups

#### Scenario: A user is tutor of one group and observer of another
- **WHEN** a user is the `tutor_id` of group A and has a `group_observers`
  row for group B
- **THEN** the system permits both roles to hold simultaneously for that
  user without conflict

### Requirement: Group role lookups back authorization decisions
The system SHALL expose server-side lookups — whether a given user is the
tutor of a given group, and whether a given user is an observer of a given
group — for use by the authorization guards. These lookups SHALL query the
real `groups` and `group_observers` tables (no stub or placeholder
implementation).

#### Scenario: Tutor lookup reflects the groups table
- **WHEN** a group's `tutor_id` is a given user
- **THEN** the tutor lookup for that user and group returns true

#### Scenario: Observer lookup reflects the group_observers table
- **WHEN** a `group_observers` row exists for a given user and group
- **THEN** the observer lookup for that user and group returns true

#### Scenario: Lookups return false for unrelated users
- **WHEN** a user is neither the tutor nor an observer of a given group
- **THEN** both the tutor lookup and the observer lookup for that user and
  group return false
