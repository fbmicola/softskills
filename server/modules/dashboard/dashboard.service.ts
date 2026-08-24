import { getGroupSet } from "@/server/modules/competencies/competencies.service";
import { latestSendAt } from "@/server/modules/feedback/feedback.repository";
import { groupAverage, roundHalfUp } from "@/server/modules/grades/grades.calc";
import { getMatrix } from "@/server/modules/grades/grades.service";
import { getGroupsForUser } from "@/server/modules/groups/groups.service";
import type { GroupSummary } from "@/server/modules/groups/groups.types";
import { listSnapshots } from "@/server/modules/snapshots/snapshots.service";
import { getStudents } from "@/server/modules/students/students.service";
import {
  countCompetencies,
  countDistinctObservers,
  countDistinctTutors,
  countGroups,
  countStudents,
  countUsers,
  feedbackOutcomeCounts,
  groupsByStudyAndLevel,
  groupWeightSums,
  recentFeedbackSends,
  recentSnapshots,
  recentUsers,
  studentEvaluationStatus,
  studentsWithoutEmail,
} from "./dashboard.repository";
import type {
  ActivityEntry,
  DashboardData,
  FeedbackStaleness,
  GroupsByStudyLevelRow,
  HealthGroupIssue,
  HealthStudentIssue,
  ScoreBand,
  ScoreHistogramBucket,
  TeacherDashboardData,
  TeacherGroupCard,
} from "./dashboard.types";

const SCORE_BANDS: ScoreBand[] = ["0-4", "5-6", "7-8", "9-10"];

/** Which band a rounded final score (0–10) falls into. */
function bandFor(rounded: number): ScoreBand {
  if (rounded <= 4) return "0-4";
  if (rounded <= 6) return "5-6";
  if (rounded <= 8) return "7-8";
  return "9-10";
}

/** Buckets raw weighted scores into the four display bands, all bands present (possibly at 0). */
export function buildScoreHistogram(rawScores: number[]): ScoreHistogramBucket[] {
  const counts = new Map<ScoreBand, number>(SCORE_BANDS.map((band) => [band, 0]));
  for (const raw of rawScores) {
    const band = bandFor(roundHalfUp(raw));
    counts.set(band, (counts.get(band) ?? 0) + 1);
  }
  return SCORE_BANDS.map((band) => ({ band, count: counts.get(band) ?? 0 }));
}

/** Merges the three activity sources by timestamp, most recent first. */
export function mergeActivity(
  users: { id: string; firstName: string; lastName: string; createdAt: Date }[],
  feedbackSends: { id: string; groupId: string; groupName: string; status: string; createdAt: Date }[],
  snapshots: { id: string; groupId: string; groupName: string; snapshotDate: Date }[],
): ActivityEntry[] {
  const entries: ActivityEntry[] = [
    ...users.map((u): ActivityEntry => ({
      type: "user-created",
      timestamp: u.createdAt.toISOString(),
      label: `Nou usuari: ${u.firstName} ${u.lastName}`,
    })),
    ...feedbackSends.map((f): ActivityEntry => ({
      type: "feedback-sent",
      timestamp: f.createdAt.toISOString(),
      label: f.status === "sent" ? "Feedback enviat" : "Feedback fallit",
      groupId: f.groupId,
      groupName: f.groupName,
    })),
    ...snapshots.map((s): ActivityEntry => ({
      type: "snapshot-saved",
      timestamp: s.snapshotDate.toISOString(),
      label: "Avaluació desada",
      groupId: s.groupId,
      groupName: s.groupName,
    })),
  ];

  return entries.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
}

function toGroupsByStudyLevel(rows: { study_name: string | null; level: number | null; count: string }[]): GroupsByStudyLevelRow[] {
  return rows.map((row) => ({
    studyName: row.study_name ?? "Sense estudi",
    level: row.level,
    count: Number(row.count),
  }));
}

/**
 * Composes every dashboard widget's data in one call, fanning independent
 * aggregate queries out via `Promise.all`. Authorization (admin-only) is the
 * caller's responsibility (route/page level, via `requireAdmin`) — this
 * service performs no session check of its own.
 */
export async function getDashboard(): Promise<DashboardData> {
  const [
    userCounts,
    groups,
    students,
    competencies,
    tutors,
    observers,
    studyLevelRows,
    weightSums,
    evaluationRows,
    feedbackOutcomeRows,
    withoutEmailRows,
    recentUserRows,
    recentFeedbackRows,
    recentSnapshotRows,
  ] = await Promise.all([
    countUsers(),
    countGroups(),
    countStudents(),
    countCompetencies(),
    countDistinctTutors(),
    countDistinctObservers(),
    groupsByStudyAndLevel(),
    groupWeightSums(),
    studentEvaluationStatus(),
    feedbackOutcomeCounts(),
    studentsWithoutEmail(),
    recentUsers(),
    recentFeedbackSends(),
    recentSnapshots(),
  ]);

  // Health: a student is complete when every assigned competency is graded
  // and there is at least one assigned competency (an unconfigured group
  // never counts as complete).
  const incompleteGroupIds = new Map<string, string>();
  const completeRawScores: number[] = [];
  for (const row of evaluationRows) {
    const assigned = Number(row.assigned_count);
    const graded = Number(row.graded_count);
    const isComplete = assigned > 0 && assigned === graded;
    if (isComplete) {
      completeRawScores.push(Number(row.raw_score));
    } else {
      incompleteGroupIds.set(row.group_id, row.group_name);
    }
  }

  const invalidWeightGroups: HealthGroupIssue[] = weightSums
    .filter((row) => Number(row.total_weight) !== 100)
    .map((row) => ({ groupId: row.group_id, groupName: row.group_name }));
  const invalidWeightGroupIds = new Set(invalidWeightGroups.map((g) => g.groupId));

  const incompleteEvaluationGroups: HealthGroupIssue[] = [...incompleteGroupIds.entries()].map(
    ([groupId, groupName]) => ({ groupId, groupName }),
  );

  const notReadyGroupIds = new Set([...invalidWeightGroupIds, ...incompleteGroupIds.keys()]);
  const totalGroups = weightSums.length;
  const readyGroups = totalGroups - notReadyGroupIds.size;

  const feedbackOutcomes = { sent: 0, failed: 0 };
  for (const row of feedbackOutcomeRows) {
    if (row.status === "sent") feedbackOutcomes.sent = Number(row.count);
    if (row.status === "failed") feedbackOutcomes.failed = Number(row.count);
  }

  return {
    kpis: {
      users: userCounts,
      groups,
      students,
      competencies,
      tutors,
      observers,
    },
    groupsByStudyLevel: toGroupsByStudyLevel(studyLevelRows),
    scoreHistogram: buildScoreHistogram(completeRawScores),
    loginMethods: { local: userCounts.local, google: userCounts.google },
    feedbackOutcomes,
    health: {
      invalidWeightGroups,
      incompleteEvaluationGroups,
      studentsWithoutEmail: withoutEmailRows.map((row) => ({
        studentId: row.student_id,
        studentName: `${row.first_name} ${row.last_name}`,
        groupId: row.group_id,
        groupName: row.group_name,
      })),
      readyGroups,
      totalGroups,
    },
    recentActivity: mergeActivity(
      recentUserRows.map((row) => ({
        id: row.id,
        firstName: row.first_name,
        lastName: row.last_name,
        createdAt: row.created_at,
      })),
      recentFeedbackRows.map((row) => ({
        id: row.id,
        groupId: row.group_id,
        groupName: row.group_name,
        status: row.status,
        createdAt: row.created_at,
      })),
      recentSnapshotRows.map((row) => ({
        id: row.id,
        groupId: row.group_id,
        groupName: row.group_name,
        snapshotDate: row.snapshot_date,
      })),
    ),
  };
}

/** Mean of already-rounded group averages, half-up rounded; null when every input is null. */
export function meanOfAverages(averages: (number | null)[]): number | null {
  const present = averages.filter((a): a is number => a !== null);
  if (present.length === 0) return null;
  return roundHalfUp(present.reduce((sum, a) => sum + a, 0) / present.length);
}

function daysSince(date: Date): number {
  const diffMs = Date.now() - date.getTime();
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

async function buildTutoredGroupCard(group: GroupSummary): Promise<{
  card: TeacherGroupCard;
  studentsWithoutEmail: HealthStudentIssue[];
  promotesCount: number;
  isComplete: boolean;
  feedback: FeedbackStaleness;
  rawScores: number[];
}> {
  const [matrix, students, groupCompetencies, snapshots, lastSentAt] = await Promise.all([
    getMatrix(group.id),
    getStudents(group.id),
    getGroupSet(group.id),
    listSnapshots(group.id),
    latestSendAt(group.id),
  ]);

  const weightSum = groupCompetencies.reduce((total, c) => total + c.weight, 0);
  const average = groupAverage(matrix.rows.map((r) => r.final));
  const evaluatedPercent =
    matrix.totalCount === 0 ? 0 : Math.round((matrix.completeCount / matrix.totalCount) * 100);

  return {
    card: {
      groupId: group.id,
      groupName: group.name,
      studentCount: matrix.totalCount,
      weightStatus: weightSum === 100 ? "balanced" : "pending",
      evaluatedPercent,
      average,
      lastSnapshotDate: snapshots[0]?.date ?? null,
    },
    studentsWithoutEmail: students
      .filter((s) => !s.email)
      .map((s) => ({
        studentId: s.id,
        studentName: `${s.firstName} ${s.lastName}`,
        groupId: group.id,
        groupName: group.name,
      })),
    promotesCount: students.filter((s) => s.promotes).length,
    // A group with no students yet has no incomplete student to flag.
    isComplete: matrix.totalCount === 0 || matrix.completeCount === matrix.totalCount,
    feedback: {
      groupId: group.id,
      groupName: group.name,
      lastSentAt: lastSentAt ? lastSentAt.toISOString() : null,
      daysSince: lastSentAt ? daysSince(lastSentAt) : null,
    },
    rawScores: matrix.rows.filter((r) => r.final !== null).map((r) => r.final!.raw),
  };
}

async function buildObservedGroupCard(group: GroupSummary) {
  const matrix = await getMatrix(group.id);
  return {
    groupId: group.id,
    groupName: group.name,
    average: groupAverage(matrix.rows.map((r) => r.final)),
    studentCount: matrix.totalCount,
  };
}

/**
 * Composes the non-admin landing page's scoped dashboard: only the groups
 * the given user tutors or observes (via `getGroupsForUser`), never any
 * other group's data. Authorization is implicit in that scoping — the
 * caller passes the signed-in user's own id, nothing else to check here.
 */
export async function getTeacherDashboard(userId: string): Promise<TeacherDashboardData> {
  const groups = await getGroupsForUser(userId);
  const tutoredGroups = groups.filter((g) => g.tutorId === userId);
  const observedOnlyGroups = groups.filter((g) => g.tutorId !== userId);

  const [tutoredResults, observedGroups] = await Promise.all([
    Promise.all(tutoredGroups.map(buildTutoredGroupCard)),
    Promise.all(observedOnlyGroups.map(buildObservedGroupCard)),
  ]);

  const cards = tutoredResults.map((r) => r.card);
  const totalStudents = cards.reduce((sum, c) => sum + c.studentCount, 0);
  const promotesCount = tutoredResults.reduce((sum, r) => sum + r.promotesCount, 0);
  const aggregateAverage = meanOfAverages(cards.map((c) => c.average));

  const chart: TeacherDashboardData["chart"] =
    tutoredResults.length === 0
      ? null
      : tutoredResults.length === 1
        ? { kind: "histogram", buckets: buildScoreHistogram(tutoredResults[0].rawScores) }
        : {
            kind: "group-averages",
            bars: cards.map((c) => ({ groupId: c.groupId, groupName: c.groupName, average: c.average })),
          };

  return {
    kpis: {
      tutoredGroups: cards.length,
      totalStudents,
      aggregateAverage,
      promotesCount,
    },
    tutoredGroups: cards,
    observedGroups,
    chart,
    pending: {
      invalidWeightGroups: cards
        .filter((c) => c.weightStatus === "pending")
        .map((c) => ({ groupId: c.groupId, groupName: c.groupName })),
      incompleteEvaluationGroups: tutoredResults
        .filter((r) => !r.isComplete)
        .map((r) => ({ groupId: r.card.groupId, groupName: r.card.groupName })),
      studentsWithoutEmail: tutoredResults.flatMap((r) => r.studentsWithoutEmail),
      feedbackStaleness: tutoredResults.map((r) => r.feedback),
    },
  };
}
