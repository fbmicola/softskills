import Link from "next/link";
import type { ObservedGroupCard as ObservedGroupCardData } from "@/server/modules/dashboard/dashboard.types";

interface ObservedGroupCardProps {
  group: ObservedGroupCardData;
}

/** Read-only summary for a group the user only observes — no badges, no actions. */
export function ObservedGroupCard({ group }: ObservedGroupCardProps) {
  return (
    <Link
      href={`/groups/${group.groupId}`}
      className="flex flex-col gap-2 rounded-radius-lg border border-border bg-surface p-4 transition-colors hover:border-accent"
    >
      <h3 className="text-sm font-medium text-text">{group.groupName}</h3>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{group.studentCount} alumnes</span>
        <span>Mitjana: {group.average ?? "—"}</span>
      </div>
    </Link>
  );
}
