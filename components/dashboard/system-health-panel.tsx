import Link from "next/link";
import { AlertTriangle, CheckCircle2, Mail, Scale } from "lucide-react";
import type { SystemHealth } from "@/server/modules/dashboard/dashboard.types";

interface SystemHealthPanelProps {
  health: SystemHealth;
}

export function SystemHealthPanel({ health }: SystemHealthPanelProps) {
  const readyRatio = health.totalGroups === 0 ? 1 : health.readyGroups / health.totalGroups;
  const hasIssues =
    health.invalidWeightGroups.length > 0 ||
    health.incompleteEvaluationGroups.length > 0 ||
    health.studentsWithoutEmail.length > 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-sm">
          <span className="text-text">Grups llestos</span>
          <span className="text-muted-foreground">
            {health.readyGroups} / {health.totalGroups}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-success transition-[width]"
            style={{ width: `${Math.round(readyRatio * 100)}%` }}
          />
        </div>
      </div>

      {!hasIssues && (
        <p className="flex items-center gap-2 text-sm text-success">
          <CheckCircle2 className="size-4" />
          Tot en ordre: cap grup té incidències.
        </p>
      )}

      {health.invalidWeightGroups.length > 0 && (
        <HealthList
          icon={Scale}
          title="Pesos que no sumen 100%"
          items={health.invalidWeightGroups.map((g) => ({
            key: g.groupId,
            href: `/groups/${g.groupId}?tab=capacitats`,
            label: g.groupName,
          }))}
        />
      )}

      {health.incompleteEvaluationGroups.length > 0 && (
        <HealthList
          icon={AlertTriangle}
          title="Avaluació incompleta"
          items={health.incompleteEvaluationGroups.map((g) => ({
            key: g.groupId,
            href: `/groups/${g.groupId}?tab=avaluacio`,
            label: g.groupName,
          }))}
        />
      )}

      {health.studentsWithoutEmail.length > 0 && (
        <HealthList
          icon={Mail}
          title="Alumnes sense correu"
          items={health.studentsWithoutEmail.map((s) => ({
            key: s.studentId,
            href: `/groups/${s.groupId}?tab=alumnes`,
            label: `${s.studentName} (${s.groupName})`,
          }))}
        />
      )}
    </div>
  );
}

function HealthList({
  icon: Icon,
  title,
  items,
}: {
  icon: typeof AlertTriangle;
  title: string;
  items: { key: string; href: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm font-medium text-destructive">
        <Icon className="size-4" />
        {title} ({items.length})
      </div>
      <ul className="flex flex-col gap-1">
        {items.map((item) => (
          <li key={item.key}>
            <Link href={item.href} className="text-sm text-accent hover:underline">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
