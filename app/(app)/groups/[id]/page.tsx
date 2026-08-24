import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";
import { requireGroupRead } from "@/server/modules/auth/auth.guards";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { isGroupTutor } from "@/server/modules/groups/groups.repository";
import {
  getCompetencies,
  getGroupSet,
} from "@/server/modules/competencies/competencies.service";
import { getGroupById, listGroups } from "@/server/modules/groups/groups.service";
import { groupAverage } from "@/server/modules/grades/grades.calc";
import { getMatrix, groupHasGrades } from "@/server/modules/grades/grades.service";
import { listSnapshots } from "@/server/modules/snapshots/snapshots.service";
import { getStudents } from "@/server/modules/students/students.service";
import { ForbiddenError, UnauthorizedError } from "@/server/shared/errors";
import { GroupDashboard, type DashboardMetrics } from "./group-dashboard";

export default async function GroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/login");

  const { id } = await params;
  const { tab } = await searchParams;

  try {
    await requireGroupRead(session.user, id);
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/login");
    if (error instanceof ForbiddenError) notFound();
    throw error;
  }

  const group = await getGroupById(id);
  if (!group) notFound();

  const isAdmin = session.user.isAdmin;

  const [students, groupCompetencies, catalog, matrix, snapshots, hasGrades, canWrite, allGroups] =
    await Promise.all([
      getStudents(id),
      getGroupSet(id),
      getCompetencies(),
      getMatrix(id),
      listSnapshots(id),
      groupHasGrades(id),
      isAdmin ? Promise.resolve(true) : isGroupTutor(session.user.userId, id),
      isAdmin ? listGroups() : Promise.resolve([]),
    ]);

  const destinationGroups = allGroups
    .filter((g) => g.id !== id)
    .map((g) => ({ id: g.id, name: g.name, code: g.code }));

  const weightSum = groupCompetencies.reduce((total, c) => total + c.weight, 0);
  const metrics: DashboardMetrics = {
    studentCount: students.length,
    competencyCount: groupCompetencies.length,
    weightStatus:
      groupCompetencies.length === 0 ? "none" : weightSum === 100 ? "balanced" : "unbalanced",
    weightSum,
    // Average of the final scores of students with a complete evaluation, or
    // null ("—") when none is complete.
    average: groupAverage(matrix.rows.map((r) => r.final)),
  };

  return (
    <GroupDashboard
      group={group}
      metrics={metrics}
      students={students}
      competencies={groupCompetencies}
      catalog={catalog}
      matrix={matrix}
      snapshots={snapshots}
      hasGrades={hasGrades}
      canWrite={canWrite}
      isAdmin={isAdmin}
      destinationGroups={destinationGroups}
      initialTab={tab}
    />
  );
}
