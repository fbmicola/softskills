"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Save, UsersRound } from "lucide-react";
import { EditDialog } from "@/components/edit-dialog";
import { ObserverManager } from "@/components/observer-manager";
import { Button } from "@/components/ui/button";
import { Tabs, type TabDef } from "@/components/ui/tabs";
import type { Group } from "@/server/modules/groups/groups.types";
import type { Competency, GroupCompetency } from "@/server/modules/competencies/competencies.types";
import type { EvaluationMatrix as MatrixData } from "@/server/modules/grades/grades.types";
import type { SnapshotSummary } from "@/server/modules/snapshots/snapshots.types";
import type { Student } from "@/server/modules/students/students.types";
import { CompetenciesSection } from "./competencies-section";
import { EvaluationMatrix } from "./evaluation-matrix";
import { FeedbackPanel } from "./feedback-panel";
import { SnapshotsPanel } from "./snapshots-panel";
import { StudentsManager } from "./students-manager";

export interface DashboardMetrics {
  studentCount: number;
  competencyCount: number;
  /** "none" (no competencies), "balanced" (sum 100), or "unbalanced". */
  weightStatus: "none" | "balanced" | "unbalanced";
  weightSum: number;
  /** Group average; null until grades exist (rendered as "—"). */
  average: number | null;
}

export interface DestinationGroup {
  id: string;
  name: string;
  code: string;
}

interface GroupDashboardProps {
  group: Group;
  metrics: DashboardMetrics;
  students: Student[];
  competencies: GroupCompetency[];
  catalog: Competency[];
  matrix: MatrixData;
  snapshots: SnapshotSummary[];
  hasGrades: boolean;
  canWrite: boolean;
  isAdmin: boolean;
  destinationGroups: DestinationGroup[];
  /** Tab to open on first render (e.g. deep-linked from the admin dashboard's health panel). */
  initialTab?: string;
}

const TABS: TabDef[] = [
  { key: "avaluacio", label: "Avaluació" },
  { key: "alumnes", label: "Alumnes" },
  { key: "capacitats", label: "Capacitats" },
  { key: "feedback", label: "Feedback" },
];

export function GroupDashboard({
  group,
  metrics,
  students,
  competencies,
  catalog,
  matrix,
  snapshots,
  hasGrades,
  canWrite,
  isAdmin,
  destinationGroups,
  initialTab,
}: GroupDashboardProps) {
  const router = useRouter();
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [observersDialogOpen, setObserversDialogOpen] = useState(false);

  async function saveSnapshot() {
    setSavingSnapshot(true);
    await fetch(`/api/groups/${group.id}/snapshots`, { method: "POST" });
    setSavingSnapshot(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-lg font-medium">{group.name}</h1>
          <p className="text-sm text-muted-foreground">
            Codi {group.code}
            {group.classroom ? ` · ${group.classroom}` : ""}
            {" · "}
            {group.studyName && group.level ? `${group.studyName} · ${group.level}` : "—"}
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={() => setObserversDialogOpen(true)}>
              <UsersRound className="size-4" />
              Gestiona observadors
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={saveSnapshot}
              disabled={savingSnapshot}
            >
              <Save className="size-4" />
              Guardar avaluació actual
            </Button>
          </div>
        )}
      </header>

      {canWrite && (
        <EditDialog
          open={observersDialogOpen}
          onOpenChange={setObserversDialogOpen}
          title="Gestiona observadors"
        >
          <ObserverManager groupId={group.id} canWrite={canWrite} />
        </EditDialog>
      )}

      <MetricsStrip metrics={metrics} />

      <Tabs
        tabs={TABS}
        defaultTab={TABS.some((t) => t.key === initialTab) ? initialTab! : "avaluacio"}
      >
        {(active) => {
          if (active === "alumnes") {
            return (
              <StudentsManager
                groupId={group.id}
                students={students}
                canWrite={canWrite}
                isAdmin={isAdmin}
                destinationGroups={destinationGroups}
              />
            );
          }
          if (active === "capacitats") {
            return (
              <CompetenciesSection
                groupId={group.id}
                assigned={competencies}
                catalog={catalog}
                canWrite={canWrite}
                hasGrades={hasGrades}
              />
            );
          }
          if (active === "feedback") {
            return <FeedbackPanel groupId={group.id} canWrite={canWrite} />;
          }
          return (
            <div className="flex flex-col gap-6">
              <EvaluationMatrix groupId={group.id} matrix={matrix} canWrite={canWrite} />
              <section className="flex flex-col gap-2 border-t border-border pt-4">
                <h3 className="text-sm font-medium">Fotos d&apos;avaluació</h3>
                <SnapshotsPanel groupId={group.id} snapshots={snapshots} canWrite={canWrite} />
              </section>
            </div>
          );
        }}
      </Tabs>
    </div>
  );
}

function MetricsStrip({ metrics }: { metrics: DashboardMetrics }) {
  const weight =
    metrics.weightStatus === "none"
      ? { label: "Pesos", value: "Sense capacitats", tone: "muted" as const }
      : metrics.weightStatus === "balanced"
        ? { label: "Pesos", value: "100%", tone: "success" as const }
        : { label: "Pesos", value: `${metrics.weightSum}% (no sumen 100)`, tone: "warning" as const };

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <MetricTile label="Alumnes" value={String(metrics.studentCount)} />
      <MetricTile label="Capacitats" value={String(metrics.competencyCount)} />
      <MetricTile label={weight.label} value={weight.value} tone={weight.tone} />
      <MetricTile
        label="Mitjana del grup"
        value={metrics.average === null ? "—" : String(metrics.average)}
      />
    </div>
  );
}

function MetricTile({
  label,
  value,
  tone = "default",
}: {
  label: string;
  value: string;
  tone?: "default" | "muted" | "success" | "warning";
}) {
  const valueClass =
    tone === "success"
      ? "text-success"
      : tone === "warning"
        ? "text-destructive"
        : tone === "muted"
          ? "text-muted-foreground"
          : "text-foreground";

  return (
    <div className="rounded-radius-lg border border-border p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`mt-1 text-sm font-medium ${valueClass}`}>{value}</p>
    </div>
  );
}
