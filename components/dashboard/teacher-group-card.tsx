import Link from "next/link";
import type { TeacherGroupCard as TeacherGroupCardData } from "@/server/modules/dashboard/dashboard.types";

interface TeacherGroupCardProps {
  group: TeacherGroupCardData;
}

/** A tutored group's summary card — the whole card links into the group. */
export function TeacherGroupCard({ group }: TeacherGroupCardProps) {
  return (
    <Link
      href={`/groups/${group.groupId}`}
      className="flex flex-col gap-3 rounded-radius-lg border border-border bg-surface p-4 transition-colors hover:border-accent"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-medium text-text">{group.groupName}</h3>
        <span
          className={`shrink-0 rounded-radius px-2 py-0.5 text-xs font-medium ${
            group.weightStatus === "balanced"
              ? "bg-success/10 text-success"
              : "bg-amber-500/10 text-amber-600"
          }`}
        >
          {group.weightStatus === "balanced" ? "100%" : "pendent"}
        </span>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{group.studentCount} alumnes</span>
        <span>Mitjana: {group.average ?? "—"}</span>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>Avaluat</span>
          <span>{group.evaluatedPercent}%</span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-accent transition-[width]"
            style={{ width: `${group.evaluatedPercent}%` }}
          />
        </div>
      </div>

      <span className="text-xs text-muted-foreground">
        {group.lastSnapshotDate ? `Última foto: ${group.lastSnapshotDate}` : "Encara sense fotos"}
      </span>
    </Link>
  );
}
