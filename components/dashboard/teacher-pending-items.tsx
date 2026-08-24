import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Mail, Scale } from "lucide-react";
import type { TeacherPendingItems as TeacherPendingItemsData } from "@/server/modules/dashboard/dashboard.types";

interface TeacherPendingItemsProps {
  pending: TeacherPendingItemsData;
}

export function TeacherPendingItems({ pending }: TeacherPendingItemsProps) {
  const hasIssues =
    pending.invalidWeightGroups.length > 0 ||
    pending.incompleteEvaluationGroups.length > 0 ||
    pending.studentsWithoutEmail.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {!hasIssues && (
        <p className="flex items-center gap-2 text-sm text-success">
          <CheckCircle2 className="size-4" />
          Tot en ordre als teus grups.
        </p>
      )}

      {pending.invalidWeightGroups.length > 0 && (
        <PendingList
          icon={Scale}
          tone="destructive"
          title="Pesos que no sumen 100%"
          items={pending.invalidWeightGroups.map((g) => ({
            key: g.groupId,
            href: `/groups/${g.groupId}?tab=capacitats`,
            label: g.groupName,
          }))}
        />
      )}

      {pending.incompleteEvaluationGroups.length > 0 && (
        <PendingList
          icon={AlertTriangle}
          tone="destructive"
          title="Avaluació incompleta"
          items={pending.incompleteEvaluationGroups.map((g) => ({
            key: g.groupId,
            href: `/groups/${g.groupId}?tab=avaluacio`,
            label: g.groupName,
          }))}
        />
      )}

      {pending.studentsWithoutEmail.length > 0 && (
        <PendingList
          icon={Mail}
          tone="destructive"
          title="Alumnes sense correu"
          items={pending.studentsWithoutEmail.map((s) => ({
            key: s.studentId,
            href: `/groups/${s.groupId}?tab=alumnes`,
            label: `${s.studentName} (${s.groupName})`,
          }))}
        />
      )}

      {pending.feedbackStaleness.length > 0 && (
        <PendingList
          icon={Clock}
          tone="neutral"
          title="Feedback enviat"
          items={pending.feedbackStaleness.map((f) => ({
            key: f.groupId,
            href: `/groups/${f.groupId}?tab=feedback`,
            label: `${f.groupName} — ${
              f.daysSince === null
                ? "mai enviat"
                : f.daysSince === 0
                  ? "avui"
                  : `fa ${f.daysSince} dies`
            }`,
          }))}
        />
      )}
    </div>
  );
}

function PendingList({
  icon: Icon,
  tone,
  title,
  items,
}: {
  icon: typeof AlertTriangle;
  tone: "destructive" | "neutral";
  title: string;
  items: { key: string; href: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className={`flex items-center gap-2 text-sm font-medium ${
          tone === "destructive" ? "text-destructive" : "text-text"
        }`}
      >
        <Icon className="size-4" />
        {title} {tone === "destructive" ? `(${items.length})` : ""}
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
