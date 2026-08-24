// Domain types for the admin dashboard. Read-only aggregation — no input
// schema needed (the module has no writes).

export interface UserCounts {
  total: number;
  local: number;
  google: number;
  admins: number;
}

export interface KpiSummary {
  users: UserCounts;
  groups: number;
  students: number;
  competencies: number;
  tutors: number;
  observers: number;
}

export interface GroupsByStudyLevelRow {
  /** "Sense estudi" when the group has no study assigned. */
  studyName: string;
  level: number | null;
  count: number;
}

export type ScoreBand = "0-4" | "5-6" | "7-8" | "9-10";

export interface ScoreHistogramBucket {
  band: ScoreBand;
  count: number;
}

export interface LoginMethodCounts {
  local: number;
  google: number;
}

export interface FeedbackOutcomeCounts {
  sent: number;
  failed: number;
}

export interface HealthGroupIssue {
  groupId: string;
  groupName: string;
}

export interface HealthStudentIssue {
  studentId: string;
  studentName: string;
  groupId: string;
  groupName: string;
}

export interface SystemHealth {
  invalidWeightGroups: HealthGroupIssue[];
  incompleteEvaluationGroups: HealthGroupIssue[];
  studentsWithoutEmail: HealthStudentIssue[];
  /** Groups whose weights sum to 100% AND every student has a complete final score. */
  readyGroups: number;
  totalGroups: number;
}

export type ActivityEntryType = "user-created" | "feedback-sent" | "snapshot-saved";

export interface ActivityEntry {
  type: ActivityEntryType;
  /** ISO timestamp, used both for display and for merge-sorting. */
  timestamp: string;
  label: string;
  groupId?: string;
  groupName?: string;
}

export interface DashboardData {
  kpis: KpiSummary;
  groupsByStudyLevel: GroupsByStudyLevelRow[];
  scoreHistogram: ScoreHistogramBucket[];
  loginMethods: LoginMethodCounts;
  feedbackOutcomes: FeedbackOutcomeCounts;
  health: SystemHealth;
  recentActivity: ActivityEntry[];
}

// --- Teacher (non-admin, scoped) dashboard ------------------------------
// A second, much smaller view of the same landing page: only the signed-in
// user's own groups (tutor + observer union), no centre-wide data.

export interface TeacherKpiSummary {
  tutoredGroups: number;
  totalStudents: number;
  /** Mean of the tutored groups' averages; null when none has one yet. */
  aggregateAverage: number | null;
  promotesCount: number;
}

/** The badge shown on a tutored group's card: "100%" or "pending". */
export type WeightBadgeStatus = "balanced" | "pending";

export interface TeacherGroupCard {
  groupId: string;
  groupName: string;
  studentCount: number;
  weightStatus: WeightBadgeStatus;
  /** 0–100, students with a complete final score over total students. */
  evaluatedPercent: number;
  average: number | null;
  /** YYYY-MM-DD of the most recent snapshot, or null when none exists yet. */
  lastSnapshotDate: string | null;
}

export interface ObservedGroupCard {
  groupId: string;
  groupName: string;
  average: number | null;
  studentCount: number;
}

export interface GroupAverageBar {
  groupId: string;
  groupName: string;
  average: number | null;
}

export type TeacherChartData =
  | { kind: "histogram"; buckets: ScoreHistogramBucket[] }
  | { kind: "group-averages"; bars: GroupAverageBar[] }
  | null;

export interface FeedbackStaleness {
  groupId: string;
  groupName: string;
  /** ISO timestamp of the latest send, or null when feedback was never sent. */
  lastSentAt: string | null;
  /** Days since `lastSentAt`, or null when feedback was never sent. */
  daysSince: number | null;
}

export interface TeacherPendingItems {
  invalidWeightGroups: HealthGroupIssue[];
  incompleteEvaluationGroups: HealthGroupIssue[];
  studentsWithoutEmail: HealthStudentIssue[];
  /** One entry per tutored group, regardless of how recent the last send was. */
  feedbackStaleness: FeedbackStaleness[];
}

export interface TeacherDashboardData {
  kpis: TeacherKpiSummary;
  tutoredGroups: TeacherGroupCard[];
  observedGroups: ObservedGroupCard[];
  chart: TeacherChartData;
  pending: TeacherPendingItems;
}
