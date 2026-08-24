# dashboard Specification

## Purpose

The dashboard is the landing page (`/`), branched by role. For users with the
admin flag it is a single-page overview of the centre's state (users, groups,
students, grading health, recent activity) with quick access to common admin
actions. For non-admin users it is a personal overview scoped to their own
groups (tutored + observed), with per-group cards, personal KPIs, a score
visualization, pending items, and quick actions into their tutored groups.
Each branch runs only its own aggregation — an admin session never runs the
teacher aggregation and vice versa.

## Requirements

### Requirement: Admin-only access
The dashboard SHALL be rendered only for a session whose user has the admin
flag, enforced server-side via `requireAdmin`. A non-admin session SHALL NOT
trigger any dashboard aggregation query and SHALL NOT receive dashboard data
in the page response.

#### Scenario: Admin loads the landing page
- **WHEN** a user with `isAdmin: true` requests `/`
- **THEN** the server aggregates and renders the full dashboard

#### Scenario: Non-admin loads the landing page
- **WHEN** a user with `isAdmin: false` requests `/`
- **THEN** the existing non-admin placeholder branch renders and no dashboard
  aggregation query runs

### Requirement: KPI summary cards
The dashboard SHALL show KPI cards for: total users (with a local/Google
split and the count of admins), total groups, total students, and the size
of the key-competency catalog. It SHALL also show the count of distinct
tutors (distinct `groups.tutor_id`) and distinct observers (distinct
`group_observers.user_id`).

#### Scenario: KPI cards reflect current counts
- **WHEN** the admin dashboard is rendered
- **THEN** each KPI card shows a count computed via a server-side aggregate
  query over the corresponding table, matching the current DB state at page
  load

### Requirement: Groups by study and level chart
The dashboard SHALL show a bar chart of group counts grouped by study and
level.

#### Scenario: Groups distributed across studies and levels
- **WHEN** groups exist across more than one study/level combination
- **THEN** the chart shows one bar (or grouped bars) per study/level
  combination with the correct count

### Requirement: Centre-wide final score distribution
The dashboard SHALL show a histogram of final competency scores across the
centre, bucketed into bands 0–4, 5–6, 7–8, 9–10. Only students with a
**complete** final score (every assigned competency graded, per the existing
`finalScore` gating and `roundHalfUp` rounding) SHALL be counted; students
with an incomplete evaluation SHALL be excluded from the histogram, not
counted as zero.

#### Scenario: Mixed complete and incomplete evaluations
- **WHEN** the centre has students with a complete final score and students
  with an incomplete evaluation
- **THEN** the histogram counts only the students with a complete final
  score, bucketed by their rounded final score into the matching band

#### Scenario: No students with a complete evaluation
- **WHEN** no student in the centre has a complete final score
- **THEN** the histogram renders with all bands empty rather than erroring

#### Scenario: Students in an unconfigured group are excluded
- **WHEN** a group has no assigned competencies (an empty evaluation formula)
- **THEN** its students are excluded from the histogram entirely — they are
  NOT counted as complete with a final score of 0 in the 0–4 band

### Requirement: Login-method and feedback outcome donuts
The dashboard SHALL show a donut chart of users by login method
(local/Google) and a donut chart of feedback sends by outcome (sent/failed),
the latter sourced from `feedback_sends`.

#### Scenario: Login method split
- **WHEN** the dashboard is rendered
- **THEN** the login-method donut shows the count of users with
  `login_method = 'local'` versus `login_method = 'google'`

#### Scenario: Feedback outcome split
- **WHEN** `feedback_sends` contains both successful and failed rows
- **THEN** the feedback donut shows the count of each outcome

### Requirement: System health panel
The dashboard SHALL show an actionable health panel listing: groups whose
competency weights do not sum to exactly 100%, groups with an incomplete
evaluation (at least one student without a complete final score), and
students without an email address. Each listed item SHALL link directly to
the relevant screen (the group's Capacitats tab for a weight issue, the
group's Avaluació tab for an incomplete evaluation, the student's record for
a missing email). The panel SHALL also show a global progress indicator of
groups that are "ready" (weights sum to 100% and every student has a complete
final score) out of all groups.

#### Scenario: Group with invalid weights
- **WHEN** a group's competency weights sum to a value other than 100
- **THEN** that group appears in the health panel's weight-issue list with a
  link to its Capacitats tab

#### Scenario: Group with incomplete evaluation
- **WHEN** a group has at least one student without a complete final score
- **THEN** that group appears in the health panel's incomplete-evaluation
  list with a link to its Avaluació tab

#### Scenario: Student without an email
- **WHEN** a student's email is empty or null
- **THEN** that student appears in the health panel's missing-email list

#### Scenario: All groups healthy
- **WHEN** every group's weights sum to 100% and every student in every group
  has a complete final score
- **THEN** the health panel shows no issues and the "groups ready" progress
  indicator shows 100%

### Requirement: Recent activity feed
The dashboard SHALL show a chronological feed combining: the most recently
created users (`users.created_at`), the most recently sent feedback
(`feedback_sends.created_at`, with the associated group), and the most recent
group snapshots (`group_snapshots.snapshot_date`).

#### Scenario: Activity feed ordering
- **WHEN** the dashboard is rendered
- **THEN** the activity feed shows entries from all three sources merged and
  ordered by their respective timestamp, most recent first

### Requirement: Quick actions
The dashboard SHALL show quick-action entry points to: create a new user,
import users from ieduca, download the full backup ZIP, and manage groups —
each linking to (or invoking) the corresponding existing screen or endpoint.

#### Scenario: Quick action navigation
- **WHEN** the admin clicks a quick action
- **THEN** they are taken to (or the action invokes) the existing
  corresponding admin feature, with no duplicated logic in the dashboard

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
