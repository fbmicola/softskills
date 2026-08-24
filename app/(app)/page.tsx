import { getServerSession } from "next-auth";
import {
  BookOpen,
  Eye,
  GraduationCap,
  ShieldCheck,
  UserCog,
  Users,
  UsersRound,
} from "lucide-react";
import { DashboardPanel } from "@/components/dashboard/dashboard-panel";
import { FeedbackOutcomeDonut } from "@/components/dashboard/feedback-outcome-donut";
import { GroupAverageBarChart } from "@/components/dashboard/group-average-bar-chart";
import { GroupsByStudyLevelChart } from "@/components/dashboard/groups-by-study-level-chart";
import { KpiCard, KpiCardGrid } from "@/components/dashboard/kpi-card";
import { LoginMethodDonut } from "@/components/dashboard/login-method-donut";
import { ObservedGroupCard } from "@/components/dashboard/observed-group-card";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { RecentActivityFeed } from "@/components/dashboard/recent-activity-feed";
import { ScoreHistogramChart } from "@/components/dashboard/score-histogram-chart";
import { SystemHealthPanel } from "@/components/dashboard/system-health-panel";
import { TeacherGroupCard } from "@/components/dashboard/teacher-group-card";
import { TeacherPendingItems } from "@/components/dashboard/teacher-pending-items";
import { TeacherQuickActions } from "@/components/dashboard/teacher-quick-actions";
import { authOptions } from "@/server/modules/auth/next-auth.config";
import { getDashboard, getTeacherDashboard } from "@/server/modules/dashboard/dashboard.service";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user.isAdmin ?? false;

  if (!isAdmin) {
    if (!session?.user) return null;

    // Scoped purely to the signed-in user's own groups (tutor + observer
    // union) — never any other group's data.
    const data = await getTeacherDashboard(session.user.userId);

    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-1">
          <h1 className="text-lg font-medium">Tauler</h1>
          <p className="text-sm text-muted-foreground">Resum dels teus grups.</p>
        </div>

        <TeacherQuickActions tutoredGroups={data.tutoredGroups} />

        <KpiCardGrid>
          <KpiCard icon={UsersRound} label="Grups" value={data.kpis.tutoredGroups} />
          <KpiCard icon={GraduationCap} label="Alumnes" value={data.kpis.totalStudents} />
          <KpiCard
            icon={ShieldCheck}
            label="Mitjana global"
            value={data.kpis.aggregateAverage ?? "—"}
          />
          <KpiCard icon={Users} label="Promocionen" value={data.kpis.promotesCount} />
        </KpiCardGrid>

        {data.tutoredGroups.length > 0 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.tutoredGroups.map((group) => (
              <TeacherGroupCard key={group.groupId} group={group} />
            ))}
          </div>
        )}

        {data.chart && (
          <DashboardPanel
            title={data.chart.kind === "histogram" ? "Distribució de notes finals" : "Mitjana per grup"}
          >
            {data.chart.kind === "histogram" ? (
              <ScoreHistogramChart buckets={data.chart.buckets} />
            ) : (
              <GroupAverageBarChart bars={data.chart.bars} />
            )}
          </DashboardPanel>
        )}

        <DashboardPanel title="Coses pendents">
          <TeacherPendingItems pending={data.pending} />
        </DashboardPanel>

        {data.observedGroups.length > 0 && (
          <DashboardPanel title="Grups on ets observador">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.observedGroups.map((group) => (
                <ObservedGroupCard key={group.groupId} group={group} />
              ))}
            </div>
          </DashboardPanel>
        )}
      </div>
    );
  }

  // The admin branch is gated purely by `isAdmin` above — no dashboard
  // aggregation runs for a non-admin session.
  const data = await getDashboard();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-medium">Tauler</h1>
        <p className="text-sm text-muted-foreground">Resum de tot el centre.</p>
      </div>

      <QuickActions />

      <KpiCardGrid>
        <KpiCard
          icon={Users}
          label="Usuaris"
          value={data.kpis.users.total}
          detail={`${data.kpis.users.local} local · ${data.kpis.users.google} Google`}
        />
        <KpiCard icon={ShieldCheck} label="Administradors" value={data.kpis.users.admins} />
        <KpiCard icon={UsersRound} label="Grups" value={data.kpis.groups} />
        <KpiCard icon={GraduationCap} label="Alumnes" value={data.kpis.students} />
        <KpiCard icon={BookOpen} label="Capacitats" value={data.kpis.competencies} />
        <KpiCard icon={UserCog} label="Tutors" value={data.kpis.tutors} />
        <KpiCard icon={Eye} label="Observadors" value={data.kpis.observers} />
      </KpiCardGrid>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DashboardPanel title="Grups per estudi i nivell">
          <GroupsByStudyLevelChart rows={data.groupsByStudyLevel} />
        </DashboardPanel>
        <DashboardPanel title="Distribució de notes finals">
          <ScoreHistogramChart buckets={data.scoreHistogram} />
        </DashboardPanel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DashboardPanel title="Usuaris per mètode d'accés">
          <LoginMethodDonut counts={data.loginMethods} />
        </DashboardPanel>
        <DashboardPanel title="Feedback enviat">
          <FeedbackOutcomeDonut counts={data.feedbackOutcomes} />
        </DashboardPanel>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DashboardPanel title="Salut del sistema">
          <SystemHealthPanel health={data.health} />
        </DashboardPanel>
        <DashboardPanel title="Activitat recent">
          <RecentActivityFeed entries={data.recentActivity} />
        </DashboardPanel>
      </div>
    </div>
  );
}
