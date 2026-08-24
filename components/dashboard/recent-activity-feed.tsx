import Link from "next/link";
import { Mail, Save, UserPlus } from "lucide-react";
import type { ActivityEntry, ActivityEntryType } from "@/server/modules/dashboard/dashboard.types";

interface RecentActivityFeedProps {
  entries: ActivityEntry[];
}

const ICON: Record<ActivityEntryType, typeof UserPlus> = {
  "user-created": UserPlus,
  "feedback-sent": Mail,
  "snapshot-saved": Save,
};

const DATE_FORMATTER = new Intl.DateTimeFormat("ca-ES", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function RecentActivityFeed({ entries }: RecentActivityFeedProps) {
  if (entries.length === 0) {
    return <p className="text-sm text-muted-foreground">Encara no hi ha activitat recent.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {entries.map((entry, index) => {
        const Icon = ICON[entry.type];
        const label = entry.groupId ? (
          <Link href={`/groups/${entry.groupId}`} className="text-accent hover:underline">
            {entry.label}
          </Link>
        ) : (
          entry.label
        );

        return (
          <li key={`${entry.type}-${entry.timestamp}-${index}`} className="flex items-start gap-3 text-sm">
            <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="flex flex-col">
              <span className="text-text">
                {label}
                {entry.groupId && entry.groupName ? ` — ${entry.groupName}` : ""}
              </span>
              <span className="text-xs text-muted-foreground">
                {DATE_FORMATTER.format(new Date(entry.timestamp))}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
