## ADDED Requirements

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
