## ADDED Requirements

### Requirement: Scoped access to a user's own groups
The non-admin branch of the landing page SHALL render a dashboard scoped to
the signed-in user's own groups, derived from `getGroupsForUser(userId)` (the
tutor+observer union). The system SHALL NOT include any group the user
neither tutors nor observes, and SHALL NOT run the admin dashboard's
centre-wide aggregation for this session.

#### Scenario: Tutor loads the landing page
- **WHEN** a non-admin user who tutors one or more groups requests `/`
- **THEN** the server renders a dashboard containing only the groups that
  user tutors or observes

#### Scenario: User with no groups loads the landing page
- **WHEN** a non-admin user who neither tutors nor observes any group
  requests `/`
- **THEN** the dashboard renders with empty/zeroed widgets rather than
  erroring, and no group card or observer section is shown

### Requirement: Personal KPI summary cards
The teacher dashboard SHALL show KPI cards for: number of groups the user
tutors, total students across those tutored groups, the aggregate average
across the user's tutored groups (the mean of each tutored group's
`groupAverage`, `null`/"—" when no tutored group has one), and the count of
the user's students marked `promotes`.

#### Scenario: KPI cards reflect only the user's tutored groups
- **WHEN** the teacher dashboard is rendered for a user tutoring two groups
- **THEN** the student-count and `promotes`-count KPI cards sum only the
  students of those two groups, and the aggregate average is the mean of the
  two groups' `groupAverage` values

### Requirement: Per-group card for tutored groups
For each group the user tutors, the dashboard SHALL show a card with: the
group's name, its student count, a weight-status badge (100% / pending), an
evaluated-percentage progress bar (students with a complete final score over
total students), the group's average, and the date of its most recent
snapshot (or an indication that none exists). Clicking the card SHALL
navigate to that group.

#### Scenario: Group with balanced weights and full evaluation
- **WHEN** a tutored group's competency weights sum to 100% and every
  student has a complete final score
- **THEN** its card shows the "100%" weight badge and a full evaluated-
  percentage progress bar

#### Scenario: Group with no snapshot yet
- **WHEN** a tutored group has never been snapshotted
- **THEN** its card shows that no snapshot exists instead of a date

#### Scenario: Clicking a group card
- **WHEN** the user clicks a tutored group's card
- **THEN** they are taken to that group's page

### Requirement: Personal score visualization
The dashboard SHALL show a histogram of final scores across the user's own
students when the user tutors exactly one group, or a per-group average bar
chart (one bar per tutored group) when the user tutors more than one group.

#### Scenario: Single tutored group
- **WHEN** the user tutors exactly one group
- **THEN** the dashboard shows a histogram of that group's students' final
  scores, using the same completeness gating as the admin dashboard's
  histogram

#### Scenario: Multiple tutored groups
- **WHEN** the user tutors more than one group
- **THEN** the dashboard shows one bar per tutored group with that group's
  average

### Requirement: Personalized pending items
The dashboard SHALL show a pending-items list, scoped to the user's own
tutored groups and students, covering: tutored groups whose weights do not
sum to 100%, students in tutored groups without a complete final score,
students in tutored groups without an email address, and — per tutored
group — how long it has been since feedback was last sent for that group
(derived from the latest `feedback_sends` row for the group), shown as "fa N
dies" or as never-sent when no send exists. Each item SHALL link to the
relevant group or student screen.

#### Scenario: Group with invalid weights
- **WHEN** one of the user's tutored groups has weights not summing to 100%
- **THEN** it appears in the pending-items list with a link to that group

#### Scenario: Group that has never had feedback sent
- **WHEN** a tutored group has no rows in `feedback_sends`
- **THEN** the pending-items list shows that no feedback has ever been sent
  for that group, rather than a stale date

### Requirement: Read-only observed groups section
When the user observes at least one group they do not tutor, the dashboard
SHALL show a separate, clearly read-only section listing those groups with
only their average and student count — no weight badge, no progress bar, no
action links beyond navigating to the group.

#### Scenario: User observes a group they do not tutor
- **WHEN** the user is an observer (not tutor) of a group
- **THEN** that group appears in the observer section showing its average
  and student count, with no editable affordance

#### Scenario: User tutors and observes different groups
- **WHEN** the user tutors group A and observes (only) group B
- **THEN** group A appears as a tutored group card and group B appears only
  in the read-only observer section, never duplicated into the tutored list

#### Scenario: User has no observer-only groups
- **WHEN** every group the user is associated with is one they tutor
- **THEN** the observer section is not rendered

### Requirement: Personal quick actions
When the user tutors at least one group, the dashboard SHALL show quick
actions to open an evaluation, send feedback, and save a snapshot, each
linking into the corresponding existing per-group screen. When the user
tutors no group (observer-only), the dashboard SHALL omit these quick
actions.

#### Scenario: Tutor quick actions
- **WHEN** the user tutors at least one group
- **THEN** the dashboard shows quick actions linking into that group's
  evaluation, feedback, and snapshot-save affordances

#### Scenario: Observer-only user
- **WHEN** the user tutors no group
- **THEN** no quick actions are shown
